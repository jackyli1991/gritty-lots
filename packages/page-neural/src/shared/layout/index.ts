import type { LayoutPanelNode, LayoutSplitterNode } from '@neural/types';

/** 面板尺寸单位 */
export type PanelUnit = NonNullable<LayoutPanelNode['useUnit']>;

/** 新增面板的默认尺寸单位 */
export const DEFAULT_PANEL_UNIT: PanelUnit = '%';

/**
 * 计算面板的 inline flex 样式（画布渲染与缩略图共用）：
 * - useUnit !== '%' → flex: 0 0 {sizeValue}{unit}（固定不伸缩）
 * - useUnit === '%' → flex: {sizeValue} 1 0px（按 sizeValue 权重伸缩，basis=0px）
 * @param panel 面板节点
 */
export function panelFlexStyle(panel: LayoutPanelNode): Record<string, string> {
  const unit = panel.useUnit ?? DEFAULT_PANEL_UNIT;
  const size = panel.sizeValue ?? 50;

  if (unit === '%') {
    return { flex: `${size} 1 0px` };
  }

  return { flex: `0 0 ${size}${unit}` };
}

/**
 * 计算面板盒模型样式：在 flex 尺寸基础上叠加背景色
 * @param panel 面板节点
 */
export function panelStyle(panel: LayoutPanelNode): Record<string, string> {
  const style = panelFlexStyle(panel);
  if (panel.backgroundColor) style.backgroundColor = panel.backgroundColor;
  return style;
}

/**
 * 计算分隔器的样式：gap 为分隔器间距
 * @param splitter 分隔器节点（渲染态可能缺省）
 */
export function splitteStyle(splitter?: LayoutSplitterNode): Record<string, string> {
  return { gap: `${splitter?.gap || 0}px` };
}

/**
 * 计算面板在缩略图中的 flex 样式：始终按 panel.percentage 等比分配，
 * 与画布中实际单位（px / %）无关，保证缩略图比例稳定
 * @param panel 面板节点
 */
export function percentFlexStyle(panel: LayoutPanelNode): Record<string, string> {
  return { flex: `${panel.percentage} 1 0px` };
}

/**
 * 从面板取出唯一的嵌套分隔器（若存在）
 * @param panel 面板节点
 * @returns 嵌套分隔器，或 undefined
 */
export function getPanelSplitter(panel: LayoutPanelNode): LayoutSplitterNode | undefined {
  return panel.children[0];
}
