import { containerSubTypes, nodeTypes } from '@neural/data/const';
import type { GraphNodeTheme } from '@neural/types';
import { type GraphActionType } from '@neural/types/actions';
import type { GraphEntityType } from '@neural/types/graph';
import type { ActionButton } from '@neural/types/table';

/** 动作分类 */
export type GraphActionGroupType = 'action:window' | 'action:http' | 'action:table';

/** 动作分类定义：面板按分类分组展示 */
export interface GraphActionGroup {
  type: GraphActionGroupType;
  label: string;
}

/** 句柄配置：true 显示且不限类型；数组仅允许连接数组内的节点类型；false / 缺省隐藏 */
export type GraphHandle = boolean | (GraphEntityType | string)[];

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
  /** 按钮属性：仅按钮类子节点使用，透传给 PrimeVue Button */
  button?: Partial<ActionButton>;
  /** 提示语：仅按钮类子节点使用，鼠标移入按钮节点时以 tooltip 展示 */
  tips?: string;
}

/** 节点通用配置：页面 / 容器 / 动作共用 */
export interface GraphNodeDefinition {
  label: string;
  icon: string;
  theme?: GraphNodeTheme;
  handles?: GraphHandles;
  /** 拖拽连线配置：按方向声明允许拖拽建立连接，未配置的方向不可拖拽；连接合法性仍按 handles 规则判断 */
  handleDragConnect?: GraphHandles;
  childrenNode?: GraphChildNode[];
}

/** 动作定义：节点展示信息 + 句柄配置 + 子节点配置 */
export interface GraphAction extends GraphNodeDefinition {
  type: GraphActionType;
  group: GraphActionGroupType;
  severity: 'secondary' | 'success' | 'info' | 'warn' | 'danger' | 'contrast';
  description: string;
}

/** 可选动作分类列表 */
export const graphActionGroups: GraphActionGroup[] = [
  { type: 'action:window', label: '开启窗口' },
  { type: 'action:http', label: 'HTTP 请求' },
  { type: 'action:table', label: '表格操作' },
];

/** 节点配置：键为页面类型、容器子类型、按钮、数据源节点类型 */
export const graphPageNodes: Record<string, GraphNodeDefinition> = {
  [nodeTypes.page]: {
    label: '页面',
    icon: 'FileText',
    theme: 'emerald',
    handles: {
      left: [nodeTypes.container, nodeTypes.tabs],
      top: true,
      right: [nodeTypes.container], // 右句柄，页面连接容器
      bottom: false,
    },
  },
  [containerSubTypes.table]: {
    label: '表格容器',
    icon: 'Box',
    theme: 'emerald',
    handles: {
      left: [nodeTypes.page, nodeTypes.button, nodeTypes.confirmButton],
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
      left: [nodeTypes.page],
      top: true,
      right: false,
      bottom: false,
    },
    childrenNode: [
      {
        label: '提交',
        type: nodeTypes.confirmButton,
        button: {
          severity: 'primary',
        },
        tips: '点击表单提交按钮时触发',
      },
    ], // 子节点类型
  },
  [containerSubTypes.tabs]: {
    label: '选项卡容器',
    icon: 'LayoutList',
    theme: 'emerald',
    handles: {
      left: [nodeTypes.page],
      top: true,
      right: [nodeTypes.page, nodeTypes.container], // 右句柄，tabs 内容引用的页面 / 容器
      bottom: false,
    },
    childrenNode: [], // 取实际配置的tab项
  },
  [nodeTypes.button]: {
    label: '按钮',
    icon: 'MousePointerClick',
    theme: 'emerald',
  },
  [nodeTypes.data]: {
    label: '数据源',
    icon: 'Database',
    theme: 'rose',
    handles: {
      bottom: [nodeTypes.action],
    },
  },
};

/** 可选动作列表：点击即可为选中按钮节点建立连接 */
export const graphActions: GraphAction[] = [
  {
    type: 'openDrawer',
    group: 'action:window',
    label: '抽屉',
    icon: 'PanelRight',
    theme: 'yellow',
    severity: 'success',
    description: '执行时从侧边滑出抽屉',
    handles: {
      left: [nodeTypes.button, nodeTypes.confirmButton, nodeTypes.cancelButton], // 左句柄，上一个连接点的类型
      right: [nodeTypes.page], // 右句柄，下一个连接点的类型
      top: false,
      bottom: false,
    },
    handleDragConnect: {
      right: true, // 允许推拽右句柄连接其他节点
    },
    childrenNode: [
      {
        label: '确认',
        type: nodeTypes.confirmButton,
        button: {
          severity: 'primary',
        },
        tips: '点击抽屉确认按钮时触发',
      },
      {
        label: '关闭',
        type: nodeTypes.cancelButton,
        button: {
          severity: 'secondary',
          variant: 'outlined',
        },
        tips: '点击抽屉关闭按钮前触发',
      },
    ], // 子节点类型
  },
  {
    type: 'openDialog',
    group: 'action:window',
    label: '弹窗',
    icon: 'AppWindow',
    theme: 'yellow',
    severity: 'info',
    description: '执行时弹出对话框',
    handles: {
      left: [nodeTypes.button, nodeTypes.confirmButton, nodeTypes.cancelButton],
      right: [nodeTypes.page, nodeTypes.container],
      top: false,
      bottom: false,
    },
    handleDragConnect: {
      right: true,
    },
    childrenNode: [
      {
        label: '确认',
        type: nodeTypes.confirmButton,
        button: {
          severity: 'primary',
        },
        tips: '点击弹窗确认按钮时触发',
      },
      {
        label: '关闭',
        type: nodeTypes.cancelButton,
        button: {
          severity: 'secondary',
          variant: 'outlined',
        },
        tips: '点击弹窗关闭按钮前触发',
      },
    ],
  },
  {
    type: 'openConfirm',
    group: 'action:window',
    label: '确认框',
    icon: 'CircleHelp',
    theme: 'yellow',
    severity: 'warn',
    description: '执行前弹出二次确认',
    handles: {
      left: [nodeTypes.button, nodeTypes.confirmButton, nodeTypes.cancelButton],
      right: false,
      top: false,
      bottom: false,
    },
    childrenNode: [
      {
        label: '确认',
        type: nodeTypes.confirmButton,
        button: {
          severity: 'primary',
        },
        tips: '点击确认按钮时触发',
      },
      {
        label: '取消',
        type: nodeTypes.cancelButton,
        button: {
          severity: 'secondary',
          variant: 'outlined',
        },
        tips: '点击取消按钮时触发',
      },
    ], // 子节点类型
  },
  {
    type: 'sendRequest',
    group: 'action:http',
    label: '发送请求',
    icon: 'Send',
    theme: 'yellow',
    severity: 'info',
    description: '按配置发起 HTTP 请求',
    handles: {
      left: [nodeTypes.button, nodeTypes.confirmButton, nodeTypes.cancelButton],
      right: [nodeTypes.data],
      top: false,
      bottom: false,
    },
    handleDragConnect: {
      right: true,
    },
    childrenNode: [
      {
        label: '请求成功',
        type: nodeTypes.confirmButton,
        button: {
          severity: 'primary',
        },
        tips: '请求成功后触发',
      },
      {
        label: '请求失败',
        type: nodeTypes.cancelButton,
        button: {
          severity: 'danger',
        },
        tips: '请求失败后触发',
      },
    ], // 子节点类型
  },
  {
    type: 'refreshTable',
    group: 'action:table',
    label: '刷新表格',
    icon: 'RefreshCw',
    theme: 'yellow',
    severity: 'secondary',
    description: '重新加载表格数据',
    handles: {
      left: [nodeTypes.button, nodeTypes.confirmButton],
      right: [containerSubTypes.table],
      top: false,
      bottom: false,
    },
    handleDragConnect: {
      right: true,
    },
  },
  {
    type: 'exportTable',
    group: 'action:table',
    label: '导出数据',
    icon: 'Download',
    theme: 'yellow',
    severity: 'secondary',
    description: '导出当前表格数据',
  },
];

/** 按类型获取动作定义 */
export function getGraphAction(type?: string): GraphAction | undefined {
  return graphActions.find((item) => item.type === type);
}

/** 节点配置：动作节点按动作类型取 graphActions，其余节点按页面类型 / 容器子类型 / 节点类型取 graphPageNodes */
export function getNodeDefinition(kind?: string): GraphNodeDefinition | undefined {
  if (!kind) return undefined;
  return getGraphAction(kind) ?? graphPageNodes[kind];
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

/** 动作子按钮类型：确认 / 取消，均可继续追加后续动作 */
const actionChildButtonTypes: string[] = [nodeTypes.confirmButton, nodeTypes.cancelButton];

/** 是否为动作子按钮节点（确认 / 取消） */
export function isActionChildButtonReferId(referId: string): boolean {
  const childType = getChildNodeType(referId);
  return !!childType && actionChildButtonTypes.includes(childType);
}
