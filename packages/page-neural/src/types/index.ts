export * from './dataModel';
export * from './graph';
import type { DataModelMode } from './dataModel';

/** 枚举项：label 为展示文本，value 为匹配值 */
export interface EnumOption {
  label: string;
  value: unknown;
}

export interface ModalOptions {
  header: string; // 标题
  position?: string; // 位置 'left' | 'right' | 'top' | 'bottom'
  showCloseIcon?: boolean; // 是否显示关闭图标
  class?: string; // 自定义类名
  component: string; // 组件类型 drawer-抽屉 dialog-弹窗组件 window-独立窗口
  // 独立窗口配置（component 为 window 时生效）
  window?: {
    width?: number; // 窗口宽度，默认 420
    height?: number; // 窗口高度，默认 800
    title?: string; // 窗口标题，缺省取 header
  };
  // 独立窗口不可用（不支持 / 被拦截 / 非用户手势）时的降级载体，默认 drawer
  windowFallback?: 'drawer' | 'dialog';
  collapse?: {
    enable?: boolean; // 是否启用手风琴模式
    defaultCollapsed?: boolean; // 默认是否折叠
  };
  delete?: {
    enable?: boolean; // 是否启用删除按钮
    label?: string; // 删除按钮文本
    message?: string; // 删除确认消息
  };
  [key: string]: any;
}

export interface FormOptions {
  columns: number; // 表单列数
  autoComplete?: boolean; // 是否开启自动完成
  schema: any; // 表单 schema
  rules: any; // 表单校验规则
  submitText?: string; // 提交按钮文本
  closeText?: string; // 关闭按钮文本
  connectedComponent?: any; // 关联组件
  onSubmit?: (data: any, key: string) => void; // 提交回调函数
}

export interface DragNodeOptions {
  type: string; // 节点类型
  source: unknown; // 源节点
  target: unknown; // 目标节点
}

export interface Container {
  id: string; // 容器 id
  name: string; // 容器名称
  type: string; // 容器类型
  subType: string; // 容器子类型
  parentId: string; // 父容器 id
  props: Record<string, any>; // 容器属性
  children: string[]; // 子容器 id 列表
}

// 布局面板节点
export interface LayoutPanelNode {
  id: string; // 面板节点 id
  name?: string; // 面板名称（可编辑，缺省时显示占位）
  type: 'splitterPanel'; // 节点类型
  percentage: number; // 百分比值，面板在所属分隔器中的占比
  sizeValue?: number; // 分隔器尺寸值（按 useUnit 解释）
  useUnit?: 'px' | '%'; // 分隔器尺寸单位 'vw' | 'vh'
  backgroundColor?: string; // 背景颜色（十六进制格式）
  containerType: ContainerType; // 容器类型（仅叶子面板可切换）
  containerId: string; // 管理的容器 id
  children: LayoutSplitterNode[]; // 子内容：嵌套分隔器（最多一个，数组以便递归统一处理）
}

// 容器类型取值，来源 src/data/options.ts 的 containerOptions
export type ContainerType = 'normal' | 'table' | 'form' | 'drawer' | 'tabs';

// 布局分隔器节点
export interface LayoutSplitterNode {
  id: string; // 分隔器节点 id
  name?: string; // 分隔器名称（可编辑，缺省时显示占位）
  type: 'splitter'; // 节点类型
  layout: 'horizontal' | 'vertical'; // 布局方向
  gap: number; // 分隔器间距（px）
  children: LayoutPanelNode[]; // 子面板列表
}

/** 页面级数据源项：仅支持 source / custom，作为 @page 引用的落点 */
export interface PageDataSourceItem {
  mode: Exclude<DataModelMode, 'reference'>; // 数据源模式
  sourceId?: string; // 数据源 id / 自定义数据唯一 id
  customJson?: string; // 自定义 JSON 字符串内容（仅当 mode 为 custom 时）
  params?: Record<string, any>; // HTTP 请求参数
  immediate?: boolean; // 是否立即请求数据
  responseField?: string; // 响应字段（可选，便于直接解析 JSON / 自定义数据）
}

// 页面属性
export interface PageProps {
  dataSourceList: PageDataSourceItem[]; // 数据源列表
  backgroundModel: Record<string, any>; // 背景模型
}

// 页面
export interface Page {
  id: string; // 页面 id
  name: string; // 页面名称
  type: string; // 页面类型
  description: string; // 页面描述
  layoutLock: boolean; // 是否锁定布局
  isRoot: boolean; // 是否为根页面
  layoutId: string; // 关联的根布局 id
  props: PageProps; // 页面属性
}

// 请求配置：宿主通过渲染组件 props 传入，统一数据源请求与表单前缀
export interface RequestConfig {
  baseUrl?: string; // 请求基础路径（数据源 URL 前缀，同时作为表单前缀展示）
  header?: Record<string, string>; // 公共请求头
}

// 数据源
export interface DataSource {
  id?: string; // 数据源 id
  name: string; // 数据源名称
  type: 'json' | 'http'; // 数据源类型
  json?: string; // JSON 字符串内容 （仅当 type 为 json 时）
  url?: string; // 数据源 url
  method?: string; // HTTP 方法 'get' | 'post' 等
  headers?: Record<string, string>; // HTTP 请求头
  params?: Record<string, string>; // HTTP 请求参数
  responseField?: string; // 响应字段
}
