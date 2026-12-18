import type { DataModelMode } from './dataModel';
import type { ActionButton } from './table';

/** 节点主题色：对应 PrimeVue 调色板名称 */
export type GraphNodeTheme = 'emerald' | 'yellow' | 'rose';

/** 图节点关联的实体类型 */
export type GraphEntityType =
  | 'page'
  | 'container'
  | 'data'
  | 'button'
  | 'action'
  | 'layout'
  | 'column'
  | 'edge'
  | 'node'
  | 'confirmButton'
  | 'cancelButton';

/** 图节点：仅保存节点自身 id 与关联实体 id */
export interface GraphNode {
  nodeId: string; // 创建节点时生成（node-xxx）
  referId: string; // 关联的 page / container / data 实体 id
  parentNode?: string; // 嵌套节点的父节点 nodeId（如表格容器内的按钮）
  data?: Record<string, any>; // 节点数据（根据节点类型不同而不同）
}

/** 图边：由节点间引用关系生成，source / target 均为 nodeId */
export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  dataLink?: boolean; // 数据模型引用边：默认隐藏，选中节点后按引用链路展示
  dragLink?: boolean; // 拖拽生成的引用边：沿用动作节点主题色，可手动删除
  mode?: DataModelMode; // 数据模型引用边的获取方式（source / reference / custom）
}

/** 图节点渲染数据：节点本体字段 + 运行时状态 */
export interface GraphNodeData {
  nodeId: string;
  referId: string;
  referenced: boolean; // 是否被其它节点引用（存在入边）
  connected: boolean; // 是否参与任意一条边（未连接节点使用警示色）
  selected: boolean; // 是否为当前选中节点（选中态渲染光晕）
}

/** 节点展示信息：由 referId 反查各实体后归一的统一结构 */
export interface GraphEntity {
  id: string;
  name: string;
  type: GraphEntityType;
  typeLabel: string; // 类型名称（页面 / 布局 / 容器 / 数据源）
  icon: string; // 节点图标（来自 graphPageNodes 配置，缺省取节点类型默认图标）
  theme: GraphNodeTheme; // 节点主题色（来自 graphPageNodes 配置，缺省取节点类型默认主题）
  subType: string; // 原始子类型（容器 subType / 动作类型 / 数据源 type 等），无子类型时为空串，用于读取节点配置
  description: string; // 补充说明（页面描述 / 面板数量 / url | json）
  hasDataModel?: boolean; // 是否已绑定数据源（仅页面 / 容器）
  button?: Partial<ActionButton>; // 按钮节点的配置（仅 button 类型使用）
  tips?: string; // 按钮节点的提示语（仅动作子按钮使用，鼠标移入时展示）
}
