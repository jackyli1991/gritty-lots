import { generateId } from '@neural/core/utils';
import { nodeTypes } from '@neural/data/const';
import { DEFAULT_PANEL_UNIT, getPanelSplitter } from '@neural/shared/layout';
import type { PanelUnit } from '@neural/shared/layout';
import type { LayoutPanelNode, LayoutSplitterNode } from '@neural/types';

/** 单位点击切换顺序 */
export const UNIT_CYCLE: readonly PanelUnit[] = ['px', '%']; //  'vw', 'vh'

/**
 * 生成布局面板节点
 * @param overrides 需要覆盖的字段（如 children）
 * @returns 面板节点，默认单位为 %、尺寸值与百分比均为 50、无子内容
 */
export function generatePanelNode(overrides?: Partial<LayoutPanelNode>): LayoutPanelNode {
  return {
    id: generateId(nodeTypes.layout),
    name: '面板',
    type: 'splitterPanel',
    useUnit: DEFAULT_PANEL_UNIT,
    sizeValue: 50,
    percentage: 50,
    containerType: 'normal',
    containerId: '',
    children: [],
    ...overrides,
  };
}

/**
 * 生成布局分隔器节点
 * @param layout 布局方向
 * @param children 子面板列表，缺省时按默认占比生成 2 个空面板
 * @returns 分隔器节点
 */
export function generateSplitterNode({
  layout,
  children,
}: {
  layout: LayoutSplitterNode['layout'];
  children?: LayoutPanelNode[];
}): LayoutSplitterNode {
  const panels = children ?? [generatePanelNode(), generatePanelNode()];
  return {
    id: generateId(nodeTypes.layout),
    name: layout === 'horizontal' ? '水平分隔器' : '垂直分隔器',
    type: 'splitter',
    layout,
    gap: 0,
    children: panels,
  };
}

/**
 * 在布局树中按 id 深度优先查找节点
 * @param root 根分隔器
 * @param id 目标节点 id
 */
export function findLayoutNode(
  root: LayoutSplitterNode | undefined,
  id: string
): LayoutSplitterNode | LayoutPanelNode | undefined {
  if (!root) return undefined;
  if (root.id === id) return root;

  for (const panel of root.children) {
    if (panel.id === id) return panel;
    const found = findLayoutNode(getPanelSplitter(panel), id);
    if (found) return found;
  }

  return undefined;
}

/**
 * 查找面板所属的直接父分隔器
 * @param root 根分隔器
 * @param panelId 面板 id
 */
export function findPanelParentSplitter(
  root: LayoutSplitterNode | undefined,
  panelId: string
): LayoutSplitterNode | undefined {
  if (!root) return undefined;

  for (const panel of root.children) {
    if (panel.id === panelId) return root;
    const nested = getPanelSplitter(panel);
    if (!nested) continue;

    const found = findPanelParentSplitter(nested, panelId);
    if (found) return found;
  }

  return undefined;
}

/**
 * 取单位循环中的下一个单位
 * @param unit 当前单位
 */
export function nextUnit(unit: PanelUnit): PanelUnit {
  const index = UNIT_CYCLE.indexOf(unit);
  return UNIT_CYCLE[(index + 1) % UNIT_CYCLE.length];
}

/**
 * 把面板轴向像素换算为相对所属分隔器的百分比
 * @param axisPx 面板沿所属分隔器轴向的真实像素
 * @param containerPx 分隔器容器轴向像素
 */
export function toPercentage(axisPx: number, containerPx: number): number {
  return containerPx > 0 ? round2((axisPx / containerPx) * 100) : 0;
}

/** 保留 2 位小数 */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** 由 percentage 与实际像素推导 sizeValue：% 直接取占比值，px 取面板实际像素 */
export function applySizeValue(panel: LayoutPanelNode, panelPx: number) {
  panel.sizeValue = panel.useUnit === 'px' ? Math.round(panelPx) : panel.percentage;
}
