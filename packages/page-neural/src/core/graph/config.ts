import type { GraphEntityType, GraphNodeTheme } from '@neural/types';

/** 节点主题色：对应 PrimeVue 调色板名称 */
export type NodeTheme = GraphNodeTheme;
/** 节点色调：主题色 + 未连接的灰色 */
export type NodeTone = NodeTheme | 'zinc';

/** 布局：页面 / 容器按引用层级从左到右树形排列；数据源置于画布上方横排 */
export const TYPE_ORDER: GraphEntityType[] = ['page', 'container', 'button'];
export const COLUMN_WIDTH = 400;
export const ROW_HEIGHT = 150;
/** 数据源行位于实体列上方一行 */
export const DATA_ROW_Y = -ROW_HEIGHT * 2;

/** 嵌套按钮在父容器内的坐标：显示在父节点右侧，按顺序纵向排列（父节点宽度 224 + 间距） */
export const BUTTON_LEFT = 240;
export const BUTTON_TOP = 8;
export const BUTTON_GAP = 50;

/** 动作节点在所属按钮节点右侧的偏移，多个动作向下错开 */
export const ACTION_OFFSET_X = 170;
export const ACTION_GAP_Y = 32;

/** 动作节点内的确认按钮子节点在父节点内的坐标：显示在动作节点卡片右侧 */
export const ACTION_CONFIRM_OFFSET_X = 240;
export const ACTION_CONFIRM_OFFSET_Y = 8;

// 可选动作小窗口
export const POP_GAP = 12;
export const POP_EDGE = 8;
export const POP_DEFAULT_SIZE = { width: 240, height: 180 };

// 节点类型 → 主题色
export const TYPE_THEME: Partial<Record<GraphEntityType, NodeTheme>> = {
  page: 'emerald',
  container: 'emerald',
  button: 'emerald',
  data: 'rose',
  action: 'yellow',
};

// 节点类型 → 默认图标
export const DEFAULT_ICON: Partial<Record<GraphEntityType, string>> = {
  page: 'FileText',
  container: 'Box',
  button: 'MousePointerClick',
  data: 'Database',
  action: 'Zap',
};

/** 节点类型默认图标：节点配置缺省时使用 */
export function getNodeIcon(type: GraphEntityType): string {
  return DEFAULT_ICON[type] ?? 'Box';
}

/** 节点类型默认主题色：节点配置缺省时使用 */
export function getNodeTheme(type: GraphEntityType): NodeTheme {
  return TYPE_THEME[type] ?? 'emerald';
}

/** 节点主题样式：边框 / 图标 / 光晕 / 选中环 / Tag severity，供节点与属性弹窗共用 */
export const TONE_CLASSES = {
  emerald: {
    border: 'border-(--p-emerald-400) dark:border-(--p-emerald-500)',
    icon: 'text-(--p-emerald-500)',
    glow: 'bg-(--p-emerald-400)/40',
    ring: 'ring-(--p-emerald-400)',
    severity: 'success',
  },
  yellow: {
    border: 'border-dashed border-(--p-yellow-400) dark:border-(--p-yellow-500)',
    icon: 'text-(--p-yellow-500)',
    glow: 'bg-(--p-yellow-400)/40',
    ring: 'ring-(--p-yellow-400)',
    severity: 'warn',
  },
  rose: {
    border: 'border-(--p-rose-400) dark:border-(--p-rose-500)',
    icon: 'text-(--p-rose-500)',
    glow: 'bg-(--p-rose-400)/40',
    ring: 'ring-(--p-rose-400)',
    severity: 'danger',
  },
  zinc: {
    border: 'border-dashed border-(--p-zinc-300) dark:border-(--p-zinc-600)',
    icon: 'text-(--p-zinc-400)',
    glow: 'bg-(--p-zinc-400)/40',
    ring: 'ring-(--p-zinc-400)',
    severity: 'secondary',
  },
} as const;
