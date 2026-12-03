import type { InjectionKey } from 'vue';

/**
 * 覆盖层挂载目标注入键。
 * 独立窗口模式下，属性面板需要把 Popover / Select 等覆盖层渲染到新窗口文档内，
 * 而不是主窗口的 document.body；未提供时组件回退为 'body'，行为与原来一致。
 */
export const overlayTargetKey: InjectionKey<HTMLElement | null> = Symbol('neural-overlay-target');
