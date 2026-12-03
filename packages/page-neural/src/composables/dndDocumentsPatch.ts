/**
 * dnd-kit 跨文档拖拽 Patch。
 *
 * 根因：@dnd-kit/dom 的 PointerSensor 在 pointerdown 时调用 `getDocuments()`
 * 来决定在哪些 document 上绑定 pointermove / pointerup / pointercancel 监听。
 * 但 `getDocuments()` 只扫描 <iframe> / <frame> 元素和父窗口 document，
 * 无法发现 window.open 或 Document Picture-in-Picture 打开的独立窗口。
 * 结果：SortableItem 虽然被 Teleport 到新窗口后 pointerdown 能触发，
 * 但 pointermove/up 监听只绑在主 document 上，新窗口里的 pointermove 不被 dnd-kit 接收，
 * 拖拽就卡住不动了。
 *
 * 方案：
 *   1) 维护一个全局 Set 存放"需要额外绑定 pointer 事件的 documents"。
 *   2) Patch `PointerSensor.prototype.handlePointerDown`：
 *      先执行原始逻辑（主 document 的监听照常绑定），
 *      再在额外 documents 上补绑 pointermove / pointerup / pointercancel。
 *   3) Patch `PointerSensor.prototype.cleanup`：
 *      拖拽结束时同时清理我们额外绑定的监听器。
 *   4) WindowSession 创建/关闭时调用 register/unregister。
 *
 * 为什么直接 patch prototype？
 *   ESM 的 `import { getDocuments } from ...` 是只读 live binding，
 *   无法在运行时重写模块函数；但 PointerSensor 类的 prototype 是可变的，
 *   可以透明地 wrap 实例方法。
 */

import { PointerSensor } from '@dnd-kit/vue';

const extraDocuments = new Set<Document>();
const extraCleanups = new WeakMap<PointerSensor, () => void>();

/**
 * 注册一个需要参与 dnd-kit pointer 事件监听的额外 document。
 * 返回一个函数，调用后将该 document 从集合中移除。
 */
export function registerExtraDocument(doc: Document): () => void {
  extraDocuments.add(doc);
  return () => {
    extraDocuments.delete(doc);
  };
}

function applyPatch() {
  // 避免重复 patch（模块 HMR 时可能多次执行）
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const proto = PointerSensor.prototype as any;
  if (proto.__neural_patched__) return;
  proto.__neural_patched__ = true;

  const originalHandlePointerDown = proto.handlePointerDown;
  const originalCleanup = proto.cleanup;

  proto.handlePointerDown = function patchedHandlePointerDown(
    event: PointerEvent,
    source: unknown,
    options: unknown
  ) {
    // 先执行原始逻辑：主 document（及 iframe）的监听会被正常绑定
    originalHandlePointerDown.call(this, event, source, options);

    if (extraDocuments.size === 0) return;

    // 在额外的 documents 上也绑定 pointermove / up / cancel / dragstart
    // （和原始 getDocuments() 返回的列表一致，但去掉了已经覆盖的主 document）
    const docs = Array.from(extraDocuments);
    const unbindExtra = this.listeners.bind(docs, [
      {
        type: 'pointermove',
        listener: (e: PointerEvent) => this.handlePointerMove(e, source),
      },
      {
        type: 'pointerup',
        listener: this.handlePointerUp,
        options: { capture: true },
      },
      { type: 'pointercancel', listener: this.handleCancel },
      {
        // 和原始 handlePointerDown 保持一致：阻止原生 draggable 与 dnd-kit 冲突
        type: 'dragstart',
        listener: this.handleCancel,
        options: { capture: true },
      },
    ]);

    // cleanup 时需要解绑这些；PointerSensor.cleanup 会被 handlePointerUp/handleCancel 调用
    const prev = extraCleanups.get(this);
    if (prev) prev();
    extraCleanups.set(this as PointerSensor, unbindExtra);
  };

  proto.cleanup = function patchedCleanup() {
    const extra = extraCleanups.get(this as PointerSensor);
    if (extra) {
      extra();
      extraCleanups.delete(this as PointerSensor);
    }
    return originalCleanup.call(this);
  };
}

// 模块加载时立即 patch；必须在任何拖拽发生前生效
applyPatch();
