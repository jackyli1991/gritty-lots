import type { GraphNodeTheme } from '@neural/types';

/** 节点主题色：对应 PrimeVue 调色板名称 */
export type NodeTheme = GraphNodeTheme;
/** 节点色调：主题色 + 未连接的灰色 */
export type NodeTone = NodeTheme | 'zinc';

/** 布局：页面 / 容器按引用层级从左到右分层排列；数据源置于画布上方横排 */
export const ROW_HEIGHT = 150;
/** 数据源行位于实体列上方一行 */
export const DATA_ROW_Y = -ROW_HEIGHT * 2;

/** 节点尺寸估算：dagre 按该尺寸排布，与实际渲染尺寸保持一致才能保证节点不重叠 */
export const CARD_WIDTH = 224;
export const CARD_HEIGHT = 72;
/** 含嵌套子按钮时的分组框宽度（与容器 / 动作节点的分组框一致） */
export const SHELL_WIDTH = 300;
/** dagre 同类节点间距与层级间距 */
export const NODE_SEP = 60;
export const RANK_SEP = 120;

/** 嵌套按钮在父节点内的坐标：显示在父节点右侧，按顺序纵向排列（父节点宽度 224 + 间距）；容器按钮与动作子按钮共用 */
export const BUTTON_LEFT = 240;
export const BUTTON_WIDTH = 96;
export const BUTTON_HEIGHT = 32;
export const BUTTON_TOP = 0;
export const BUTTON_GAP = 12;

// 可选动作小窗口
export const POP_GAP = 12;
export const POP_EDGE = 8;
export const POP_DEFAULT_SIZE = { width: 240, height: 180 };

/** 节点主题样式：边框 / 图标 / 光晕 / 选中环 / 浅色背景 / Tag severity，供节点与属性弹窗共用 */
export const TONE_CLASSES = {
  emerald: {
    border: 'border-(--p-emerald-400) dark:border-(--p-emerald-500)',
    icon: 'text-(--p-emerald-500)',
    glow: 'bg-(--p-emerald-400)/40',
    ring: 'ring-(--p-emerald-400)',
    bg: 'bg-(--p-emerald-50) dark:bg-(--p-emerald-950)',
    severity: 'success',
  },
  yellow: {
    border: 'border border-(--p-yellow-400) dark:border-(--p-yellow-500)',
    icon: 'text-(--p-yellow-500)',
    glow: 'bg-(--p-yellow-400)/40',
    ring: 'ring-(--p-yellow-400)',
    bg: 'bg-(--p-yellow-50) dark:bg-(--p-yellow-950)',
    severity: 'warn',
  },
  rose: {
    border: 'border-(--p-rose-400) dark:border-(--p-rose-500)',
    icon: 'text-(--p-rose-500)',
    glow: 'bg-(--p-rose-400)/40',
    ring: 'ring-(--p-rose-400)',
    bg: 'bg-(--p-rose-50) dark:bg-(--p-rose-950)',
    severity: 'danger',
  },
  zinc: {
    border: 'border-dashed border-(--p-zinc-300) dark:border-(--p-zinc-600)',
    icon: 'text-(--p-zinc-400)',
    glow: 'bg-(--p-zinc-400)/40',
    ring: 'ring-(--p-zinc-400)',
    bg: 'bg-(--p-zinc-50) dark:bg-(--p-zinc-950)',
    severity: 'secondary',
  },
} as const;
