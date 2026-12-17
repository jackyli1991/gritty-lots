/**
 * 运行时 Tailwind 编译器。
 *
 * 背景：Tailwind v4 在构建期通过静态扫描 `src/**` 生成样式，用户在设计器里
 * 动态填写（如弹窗的 class 配置）的类名在源码中并不存在，因此不会被生成。
 * 这里在运行时用 Tailwind 官方编译器把这些动态类名编译成 CSS，注入到页面。
 *
 * 设计要点：
 * - 编译器懒加载：`compile` 与主题资源通过动态 `import()` 引入，被拆成独立
 *   chunk，仅在首次出现动态类名时才加载，不增加主包体积。
 * - 单例编译器 + 增量构建：编译一次，后续只对新类名执行 build，避免重复开销。
 * - 不注入 preflight：输入 CSS 只 @import theme / utilities，避免与构建期样式
 *   重复 reset；theme 变量放进 @layer theme，工具类放进 @layer utilities，
 *   与构建期优先级一致，不会覆盖宿主自定义主题。
 * - 专用 style 标签：所有动态样式集中在一个带 data 标记的 style 中，便于识别与更新。
 */

type TailwindCompiler = Awaited<ReturnType<typeof import('tailwindcss').compile>>;

/** 承载运行时生成样式的 style 标签标记 */
const STYLE_MARKER = 'data-p-neural-runtime-tailwind';

/**
 * 编译输入：只引入主题变量与工具类，不引入 preflight（base）。
 * 通过 `layer()` 让输出落入与构建期相同的 cascade 层。
 */
const INPUT_CSS = [
  '@import "tailwindcss/theme.css" layer(theme);',
  '@import "tailwindcss/utilities.css" layer(utilities);',
].join('\n');

/** 懒加载的单例编译器 */
let compilerPromise: Promise<TailwindCompiler> | null = null;

/** 已收集到的动态类名（去重） */
const knownClasses = new Set<string>();

/** 串行化构建任务，避免并发 build 交错写入 */
let buildQueue: Promise<void> = Promise.resolve();

/**
 * 创建编译器实例（仅一次）。
 *
 * 这里的三个动态 import 是体积优化的关键：Tailwind 编译器与主题资源会被
 * 拆成独立 chunk，只有真正用到动态类名时才拉取，主包不为其买单。
 */
async function createCompiler(): Promise<TailwindCompiler> {
  const [{ compile }, themeModule, utilitiesModule] = await Promise.all([
    import('tailwindcss'),
    import('tailwindcss/theme.css?raw'),
    import('tailwindcss/utilities.css?raw'),
  ]);

  /** 供编译器解析 @import 的本地样式资源 */
  const stylesheets: Record<string, string> = {
    'tailwindcss/theme.css': themeModule.default,
    'tailwindcss/utilities.css': utilitiesModule.default,
  };

  return compile(INPUT_CSS, {
    base: '/',
    loadStylesheet: async (id: string) => {
      const content = stylesheets[id];
      if (content === undefined) {
        throw new Error(`[page-neural] runtime Tailwind 不支持的 @import: ${id}`);
      }
      return { path: id, base: '/', content };
    },
  });
}

/** 获取编译器单例；失败时重置以便下次重试 */
function getCompiler(): Promise<TailwindCompiler> {
  if (!compilerPromise) {
    compilerPromise = createCompiler().catch((error) => {
      compilerPromise = null;
      throw error;
    });
  }
  return compilerPromise;
}

/** 获取（或创建）专用的结果 style 标签 */
function getStyleElement(): HTMLStyleElement {
  const existing = document.querySelector<HTMLStyleElement>(`style[${STYLE_MARKER}]`);
  if (existing) return existing;

  const style = document.createElement('style');
  style.setAttribute(STYLE_MARKER, '');
  document.head.appendChild(style);
  return style;
}

/** 把所有已知类名重新编译并写入 style 标签 */
async function rebuild(): Promise<void> {
  const compiler = await getCompiler();
  const css = compiler.build(Array.from(knownClasses));
  getStyleElement().textContent = css;
}

/** 将一次构建排入队列，保证顺序与错误隔离 */
function scheduleRebuild(): void {
  buildQueue = buildQueue.then(rebuild).catch((error) => {
    console.error('[page-neural] runtime Tailwind 编译失败：', error);
  });
}

/**
 * 注册动态 Tailwind 类名：拆分空白后加入编译器，增量生成对应样式。
 * 传入空值或不包含类名时不做任何事，方便直接绑定可空配置。
 *
 * @param classNames 形如 "w-96 bg-red-500 hover:bg-blue-600" 的类名字符串
 */
export function registerTailwindClasses(classNames?: string | null): void {
  if (typeof document === 'undefined' || !classNames) return;

  const parts = classNames.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return;

  let changed = false;
  for (const name of parts) {
    if (!knownClasses.has(name)) {
      knownClasses.add(name);
      changed = true;
    }
  }

  if (changed) scheduleRebuild();
}
