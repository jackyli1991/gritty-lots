import { computed, inject } from 'vue';

import { overlayTargetKey } from './overlayTarget';

/**
 * 覆盖层挂载目标。
 * 独立窗口模式下由窗口面板通过 provide 注入新窗口内的覆盖层根节点，
 * 未提供时回退为 'body'，与 PrimeVue 默认行为一致。
 * @returns 可直接绑定到覆盖层组件 appendTo 的计算属性
 */
export function useOverlayAppendTo() {
  const overlayTarget = inject(overlayTargetKey, null);
  return computed<HTMLElement | string>(() => overlayTarget ?? 'body');
}
