import { containerSubTypes, nodeTypes } from '@neural/data/const';
import type { GraphNodeTheme } from '@neural/types';
import { type GraphActionType } from '@neural/types/actions';

export { type GraphActionType };

/** 动作分类 */
export type GraphActionGroupType = 'window' | 'http' | 'table';

/** 动作分类定义：面板按分类分组展示 */
export interface GraphActionGroup {
  type: GraphActionGroupType;
  label: string;
}

/** 确认按钮子节点类型：由 childrenNode 配置生成 */
export const confirmButtonType = 'confirmButton';

/** 节点种类：用于句柄连接类型匹配（容器使用子类型，句柄配置中的 container 可匹配任意容器子类型，动作节点使用动作类型） */
export type GraphNodeKind =
  | 'page'
  | 'container'
  | 'table'
  | 'form'
  | 'tabs'
  | 'normal'
  | 'drawer'
  | 'button'
  | 'data'
  | 'confirmButton'
  | GraphActionType;

/** 句柄配置：true 显示且不限类型；数组仅允许连接数组内的节点类型；false / 缺省隐藏 */
export type GraphHandle = boolean | GraphNodeKind[];

/** 节点四向句柄配置：left / right 为结构引用，top / bottom 为数据模型引用 */
export interface GraphHandles {
  left?: GraphHandle;
  right?: GraphHandle;
  top?: GraphHandle;
  bottom?: GraphHandle;
}

/** 子节点配置：按配置在父节点内生成嵌套节点 */
export interface GraphChildNode {
  label: string;
  type: string;
}

/** 节点通用配置：页面 / 容器 / 动作共用 */
export interface GraphNodeDefinition {
  label: string;
  icon: string;
  theme?: GraphNodeTheme;
  handles?: GraphHandles;
  childrenNode?: GraphChildNode[];
}

/** 可选动作分类列表 */
export const graphActionGroups: GraphActionGroup[] = [
  { type: 'window', label: '开启窗口' },
  { type: 'http', label: 'HTTP 请求' },
  { type: 'table', label: '表格操作' },
];

/** 页面 / 容器节点配置：键为页面类型或容器子类型 */
export const graphPageNodes: Record<string, GraphNodeDefinition> = {
  [nodeTypes.page]: {
    label: '页面',
    icon: 'FileText',
    theme: 'emerald',
    handles: {
      left: ['container', 'tabs'],
      top: true,
      right: ['container'], // 右句柄，页面连接容器
      bottom: false,
    },
  },
  [containerSubTypes.table]: {
    label: '表格容器',
    icon: 'Box',
    theme: 'emerald',
    handles: {
      left: ['page'],
      top: true,
      right: false,
      bottom: false,
    },
    childrenNode: [], // 取实际配置的表格按钮
  },
  [containerSubTypes.form]: {
    label: '表单容器',
    icon: 'Box',
    theme: 'emerald',
    handles: {
      left: ['page'],
      top: true,
      right: false,
      bottom: false,
    },
    childrenNode: [
      {
        label: '确认',
        type: confirmButtonType,
      },
    ], // 子节点类型
  },
  [containerSubTypes.tabs]: {
    label: '选项卡容器',
    icon: 'Tabs',
    theme: 'emerald',
    handles: {
      left: ['page'],
      top: true,
      right: ['page', 'container'], // 右句柄，tabs 内容引用的页面 / 容器
      bottom: false,
    },
    childrenNode: [], // 取实际配置的tab项
  },
};

/** 动作定义：节点展示信息 + 句柄配置 + 子节点配置 */
export interface GraphAction extends GraphNodeDefinition {
  type: GraphActionType;
  group: GraphActionGroupType;
  severity: 'secondary' | 'success' | 'info' | 'warn' | 'danger' | 'contrast';
  description: string;
}

/** 可选动作列表：点击即可为选中按钮节点建立连接 */
export const graphActions: GraphAction[] = [
  {
    type: 'openDrawer',
    group: 'window',
    label: '抽屉',
    icon: 'PanelRight',
    severity: 'success',
    description: '执行时从侧边滑出抽屉',
    handles: {
      left: ['button', 'confirmButton'], // 左句柄，上一个连接点的类型
      right: ['page'], // 右句柄，下一个连接点的类型
      top: true,
      bottom: false,
    },
    childrenNode: [
      {
        label: '确认',
        type: confirmButtonType,
      },
    ], // 子节点类型
  },
  {
    type: 'openDialog',
    group: 'window',
    label: '弹窗',
    icon: 'AppWindow',
    severity: 'info',
    description: '执行时弹出对话框',
    handles: {
      left: ['button', 'confirmButton'],
      right: ['page'],
      top: true,
      bottom: false,
    },
    childrenNode: [
      {
        label: '确认',
        type: confirmButtonType,
      },
    ],
  },
  {
    type: 'openConfirm',
    group: 'window',
    label: '确认框',
    icon: 'CircleHelp',
    severity: 'warn',
    description: '执行前弹出二次确认',
    handles: {
      left: ['button', 'confirmButton'],
      right: ['page'],
      top: true,
      bottom: false,
    },
    childrenNode: [
      {
        label: '确认',
        type: confirmButtonType,
      },
    ], // 子节点类型
  },
  {
    type: 'sendRequest',
    group: 'http',
    label: '发送请求',
    icon: 'Send',
    severity: 'info',
    description: '按配置发起 HTTP 请求',
    handles: {
      left: ['button', 'confirmButton'],
      right: ['page'],
      top: true,
      bottom: false,
    },
    childrenNode: [
      {
        label: '确认',
        type: confirmButtonType,
      },
    ], // 子节点类型
  },
  {
    type: 'refreshTable',
    group: 'table',
    label: '刷新表格',
    icon: 'RefreshCw',
    severity: 'secondary',
    description: '重新加载表格数据',
  },
  {
    type: 'exportTable',
    group: 'table',
    label: '导出数据',
    icon: 'Download',
    severity: 'secondary',
    description: '导出当前表格数据',
  },
];

/** 按类型获取动作定义 */
export function getGraphAction(type?: string): GraphAction | undefined {
  return graphActions.find((item) => item.type === type);
}

/** 句柄是否显示：true 或非空数组时显示 */
export function isHandleVisible(handle?: GraphHandle): boolean {
  return handle === true || (Array.isArray(handle) && handle.length > 0);
}

/** 容器子类型集合：句柄配置中的 container 可匹配任意容器子类型 */
const containerKinds: string[] = Object.values(containerSubTypes);

/** 句柄是否允许连接指定类型节点：缺省 / true 不限制，false 禁止，数组按类型匹配（container 为容器通配） */
export function isHandleTypeAllowed(handle: GraphHandle | undefined, kind?: string): boolean {
  if (handle === undefined) return true;
  if (handle === true) return true;
  if (handle === false) return false;
  if (!kind) return false;
  return handle.some(
    (item) => item === kind || (item === 'container' && containerKinds.includes(kind))
  );
}

/** 动作是否可由指定类型的节点发起：用于动作面板过滤与连接校验 */
export function isActionAvailableFrom(action: GraphAction | undefined, kind?: string): boolean {
  if (!action || !kind) return false;
  return isHandleTypeAllowed(action.handles?.left, kind);
}

/** 生成子节点 referId：{type}:{父节点 referId}，保证同一父节点下同类子节点唯一 */
export function createChildReferId(type: string, ownerReferId: string): string {
  return `${type}:${ownerReferId}`;
}

/** 解析子节点 referId 的类型前缀，普通实体 referId 返回 undefined */
export function getChildNodeType(referId: string): string | undefined {
  const index = referId.indexOf(':');
  return index > 0 ? referId.slice(0, index) : undefined;
}

/** 是否为确认按钮子节点 */
export function isConfirmButtonReferId(referId: string): boolean {
  return getChildNodeType(referId) === confirmButtonType;
}
