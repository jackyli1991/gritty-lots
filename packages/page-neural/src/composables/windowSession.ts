/**
 * 独立属性窗口会话管理。
 *
 * 优先使用 Document Picture-in-Picture（同上下文、始终置顶），
 * 不支持时降级为 window.open 的空白弹窗。
 * 两种方式都与主页面同源同 Realm，面板通过 Teleport 渲染进新文档，
 * 因此无需任何跨窗口消息通信，直接共享主应用的响应式数据。
 */

const WINDOW_NAME = 'neural-prop-editor';
const DEFAULT_WIDTH = 420;
const DEFAULT_HEIGHT = 800;

import { registerExtraDocument } from './dndDocumentsPatch';

/** Document PiP 的最小类型声明（TS lib.dom 尚未稳定提供） */
interface DocumentPictureInPictureApi {
  window: Window | null;
  requestWindow: (options?: {
    width?: number;
    height?: number;
    disallowReturnToOpener?: boolean;
    preferInitialWindowPlacement?: boolean;
  }) => Promise<Window>;
}

export interface WindowSessionOptions {
  width?: number;
  height?: number;
  title?: string;
  /** 用户手动关闭窗口时回调（主窗口主动关闭不触发） */
  onClose?: () => void;
}

export interface WindowSession {
  id: number;
  kind: 'pip' | 'popup';
  win: Window | null;
  /** 面板宿主容器（Teleport 目标） */
  hostEl: HTMLElement;
  /** 覆盖层 Portal 目标（Popover / Select 等） */
  overlayRootEl: HTMLElement;
  /** 是否已就绪可渲染 */
  ready: boolean;
  /** 是否已关闭 */
  closed: boolean;
  /** 主动关闭并清理 */
  cleanup: () => void;
}

let sessionSeq = 0;
const activeSessions = new Set<WindowSession>();

function getDocumentPictureInPicture(): DocumentPictureInPictureApi | null {
  if (typeof window === 'undefined') return null;
  const api = (window as unknown as { documentPictureInPicture?: DocumentPictureInPictureApi })
    .documentPictureInPicture;
  return api && typeof api.requestWindow === 'function' ? api : null;
}

/** 复制主窗口样式与主题属性到目标文档（不读取 cssRules，规避跨域 SecurityError） */
export function syncDocumentStyles(sourceDoc: Document, targetDoc: Document): () => void {
  const copyStyleNodes = () => {
    sourceDoc.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
      targetDoc.head.append(node.cloneNode(true));
    });
  };

  /** 同步 html / body 上的主题相关属性（暗色模式、字体变量等） */
  const syncRootAttributes = () => {
    const { documentElement, body } = sourceDoc;
    targetDoc.documentElement.className = documentElement.className;
    targetDoc.documentElement.dir = documentElement.dir;
    targetDoc.documentElement.lang = documentElement.lang;
    targetDoc.documentElement.style.cssText = documentElement.style.cssText;
    targetDoc.body.className = body.className;
  };

  copyStyleNodes();
  syncRootAttributes();

  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach((node) => {
          if (
            node.nodeType === Node.ELEMENT_NODE &&
            (node as Element).matches('style, link[rel="stylesheet"]')
          ) {
            targetDoc.head.append(node.cloneNode(true));
          }
        });
        return;
      }
      // 主题切换 / 字体变量变化
      syncRootAttributes();
    });
  });

  observer.observe(sourceDoc.head, { childList: true });
  observer.observe(sourceDoc.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'dir', 'lang', 'style'],
  });
  observer.observe(sourceDoc.body, { attributes: true, attributeFilter: ['class', 'style'] });

  return () => observer.disconnect();
}

function dispatchToMain(event: Event) {
  try {
    document.dispatchEvent(event);
  } catch {
    // 主文档不可用时静默忽略
  }
}

/**
 * 事件桥接：PrimeVue 覆盖层的外点关闭 / Esc 监听绑定在主 document 上，
 * 新窗口内的点击与按键无法触达，这里做最小化转发。
 */
export function bridgeWindowEvents(targetDoc: Document, overlayRootEl: HTMLElement): () => void {
  const onClick = (event: MouseEvent) => {
    const path = event.composedPath?.() ?? [];
    // 点击落在覆盖层内部：交给覆盖层自身处理
    if (path.includes(overlayRootEl)) return;
    // 点击前没有打开的覆盖层：无需桥接（避免把刚展开的下拉立即关闭）
    if (overlayRootEl.childElementCount === 0) return;
    // 微任务转发：让触发元素自身的点击逻辑先执行，再补一次外点关闭
    Promise.resolve().then(() => {
      dispatchToMain(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
  };

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    dispatchToMain(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  };

  targetDoc.addEventListener('click', onClick, true);
  targetDoc.addEventListener('keydown', onKeydown, true);

  return () => {
    targetDoc.removeEventListener('click', onClick, true);
    targetDoc.removeEventListener('keydown', onKeydown, true);
  };
}

function buildSession(
  kind: WindowSession['kind'],
  win: Window,
  options: WindowSessionOptions
): WindowSession | null {
  let doc: Document;
  try {
    doc = win.document;
  } catch {
    // 窗口被导航到跨域地址，无法接管
    return null;
  }

  if (kind === 'popup') {
    try {
      // 写入最小骨架，避免 about:blank 的 readyState 竞态
      doc.open();
      doc.write('<!DOCTYPE html><html><head></head><body></body></html>');
      doc.close();
    } catch {
      return null;
    }
  }

  const hostEl = doc.createElement('div');
  hostEl.id = 'neural-modal-window-root';
  hostEl.className = 'h-screen w-screen overflow-auto';
  // 覆盖层根节点不设置定位样式，保证 PrimeVue absolutePosition 以 body 为坐标基准
  const overlayRootEl = doc.createElement('div');
  overlayRootEl.id = 'neural-overlay-root';
  doc.body.append(hostEl, overlayRootEl);
  doc.body.style.margin = '0';
  doc.body.style.overflow = 'auto';
  if (options.title) doc.title = options.title;

  const disconnectStyles = syncDocumentStyles(document, doc);
  const unbindEvents = bridgeWindowEvents(doc, overlayRootEl);
  const unregisterDndDoc = registerExtraDocument(doc);

  const session: WindowSession = {
    id: ++sessionSeq,
    kind,
    win,
    hostEl,
    overlayRootEl,
    ready: true,
    closed: false,
    cleanup: () => cleanup(),
  };

  let timer: ReturnType<typeof setInterval> | null = null;

  const onPageHide = () => {
    handleClose();
  };

  function cleanup() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    disconnectStyles();
    unbindEvents();
    unregisterDndDoc();
    try {
      win.removeEventListener('pagehide', onPageHide);
    } catch {
      // 文档可能已销毁
    }
    activeSessions.delete(session);
  }

  function handleClose() {
    if (session.closed) return;
    session.closed = true;
    session.ready = false;
    cleanup();
    options.onClose?.();
  }

  // 用户手动关闭窗口
  try {
    win.addEventListener('pagehide', onPageHide);
  } catch {
    // 忽略
  }

  if (kind === 'popup') {
    // window.open 没有可靠的 close 事件，轮询兜底
    timer = setInterval(() => {
      try {
        if (win.closed) handleClose();
      } catch {
        handleClose();
      }
    }, 500);
  }

  session.cleanup = () => {
    if (session.closed) return;
    session.closed = true;
    session.ready = false;
    cleanup();
    // 延迟关闭窗口，给 Vue 一点点时间卸载 Teleport 内容，避免操作已销毁文档
    setTimeout(() => {
      try {
        if (!win.closed) win.close();
      } catch {
        // 忽略
      }
    }, 0);
  };

  activeSessions.add(session);
  return session;
}

function createPopupSession(options: WindowSessionOptions): WindowSession | null {
  if (typeof window === 'undefined') return null;
  const width = options.width ?? DEFAULT_WIDTH;
  const height = options.height ?? DEFAULT_HEIGHT;
  const left = Math.max(
    0,
    Math.round((window.screenX || 0) + ((window.outerWidth || width) - width) / 2)
  );
  const top = Math.max(
    0,
    Math.round((window.screenY || 0) + ((window.outerHeight || height) - height) / 2)
  );
  const features = `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;
  let win: Window | null = null;
  try {
    win = window.open('', WINDOW_NAME, features);
  } catch {
    return null;
  }
  // 弹窗被拦截
  if (!win) return null;
  return buildSession('popup', win, options);
}

function createPipSession(
  api: DocumentPictureInPictureApi,
  options: WindowSessionOptions
): Promise<WindowSession | null> {
  const width = options.width ?? DEFAULT_WIDTH;
  const height = options.height ?? DEFAULT_HEIGHT;
  let pipWin = api.window;
  if (pipWin && !pipWin.closed) {
    return Promise.resolve(buildSession('pip', pipWin, options));
  }
  let request: Promise<Window>;
  try {
    request = api.requestWindow({
      width,
      height,
      disallowReturnToOpener: true,
      preferInitialWindowPlacement: true,
    });
  } catch {
    // 非用户手势等同步异常：降级弹窗
    return Promise.resolve(createPopupSession(options));
  }
  return request.then(
    (win) => buildSession('pip', win, options),
    () => createPopupSession(options)
  );
}

/** 创建独立窗口会话；返回 null 表示不可用（不支持或弹窗被拦截） */
export function createWindowSession(
  options: WindowSessionOptions = {}
): Promise<WindowSession | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  // 单窗口约束：先关闭已有窗口
  closeAllWindowSessions();

  const api = getDocumentPictureInPicture();
  if (api) return createPipSession(api, options);
  return Promise.resolve(createPopupSession(options));
}

/** 关闭所有独立窗口（主窗口卸载时兜底） */
export function closeAllWindowSessions() {
  Array.from(activeSessions).forEach((session) => session.cleanup());
}

// 主窗口关闭时避免残留独立窗口
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', closeAllWindowSessions);
}
