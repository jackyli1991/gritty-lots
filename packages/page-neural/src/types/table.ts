import type { Component } from 'vue';

import type { DataModelOptions } from './dataModel';

/** 内置编辑组件类型 */
export type BuiltinEditComponentType =
  | 'InputText'
  | 'InputNumber'
  | 'Select'
  | 'ToggleSwitch'
  | 'TagTypes'
  | 'ColorPicker';

/** 单元格编辑配置 */
export interface TableColumnEditConfig {
  /** 是否开启编辑 */
  enable: boolean;
  /** 编辑组件：内置字符串 key，或直接传 Vue Component */
  component?: BuiltinEditComponentType | Component;
  /** Select 等组件的选项数据 */
  options?: { value: string; label: string }[];
  /** 透传给编辑组件的额外 props（如 InputNumber 的 min/max、Select 的 optionLabel 等） */
  [key: string]: unknown;
}

/** 内置列类型：决定该列在 DataTable 中的渲染方式 */
export type BuiltinTableColumnType =
  | 'selection' // 单选列
  | 'multiSelection' // 多选列
  | 'index' // 序号列
  | 'text' // 文本
  | 'tag' // 标签
  | 'multiTag' // 多标签
  | 'image' // 图片
  | 'link' // 链接
  | 'progress' // 进度条
  | 'color' // 颜色
  | 'multiFields' // 多字段
  | 'action'; // 操作列

/** 表格列类型：内置类型 + 通过 registerTableColumn 注册的自定义类型 */
export type TableColumnType = BuiltinTableColumnType | (string & {});

/** 多字段列布局节点：flex 布局树，children 为空表示叶子字段块 */
export interface MultiFieldLayoutNode {
  /** 子节点排列方向：x 水平 / y 垂直 */
  direction: 'x' | 'y';
  /** 子节点间距（px），仅容器节点生效 */
  gap: number;
  /** 关联字段，叶子节点用于展示字段 */
  field: string;
  /** 子节点 */
  children: MultiFieldLayoutNode[];
}

/** 水平对齐 */
export type TableColumnAlign = 'left' | 'center' | 'right';

/** 固定列位置 */
export type TableColumnFixed = 'left' | 'right' | null;

/** 操作列「更多」按钮的固定 id，配置层注入 / 渲染层提取均据此识别 */
export const MORE_ACTION_BTN_ID = 'table-action-more';

// 自定义字段
export interface CustomField {
  type: 'custom';
  value: string;
}

// 表格列表字段
export type Field = string | CustomField;

/** 操作列按钮配置 */
export interface ActionButton {
  /** 按钮唯一标识 */
  id: string;
  /** 按钮文本 */
  content: string;
  /** 按钮类型 */
  severity?: 'secondary' | 'success' | 'info' | 'warn' | 'danger' | 'contrast' | 'primary';
  /** 按钮样式 */
  variant?: 'outlined' | 'text' | 'link';
  /** 是否为圆形按钮 */
  rounded?: boolean;
  /** 是否带阴影 */
  raised?: boolean;
  /** 图标名称 */
  icon?: string;
}

export interface TableColumn {
  /** 行唯一 id，排序 / diff 用 */
  id: string;
  /** 列类型 */
  type: TableColumnType;
  /** 列标题（selection/multiSelection/index 可不填） */
  title: string;
  /** 绑定字段；非数据列（selection/multiSelection/index/action）留空 */
  field: Field[] | string;
  /** 列宽（像素），0 / null 表示自适应 */
  width?: number | null;
  /** 水平对齐 */
  align?: TableColumnAlign;
  /** 固定列位置 */
  fixed?: TableColumnFixed;
  /** 是否隐藏 */
  hide?: boolean;
  /** 是否可排序（仅数据类型列有效） */
  sortable?: boolean;
  /** 标签 / 多标签列：枚举数据的数据模型配置 */
  dataModel?: DataModelOptions;
  /** 标签类型 */
  severity?: string;
  /** 文本列：最多显示行数，超出省略；未配置时单行省略 */
  rows?: number;
  /** 多标签列：最多显示的标签数量，超出时以 +n 展示；未配置时显示全部 */
  maxTags?: number;
  /** 链接列：链接文本，未配置时显示链接地址 */
  linkText?: string;
  /** 进度条列：进度条模式，未配置时为 determinate */
  mode?: 'determinate' | 'indeterminate';
  /** 进度条列：是否显示百分比文本，默认显示 */
  showValue?: boolean;
  /** 进度条列：进度条高度（px），未配置时默认 6 */
  barHeight?: number;
  /** 颜色列：是否显示颜色值文本，默认显示 */
  showColorValue?: boolean;
  /** 操作列：按钮配置 */
  actionBtns?: ActionButton[];
  /** 操作列：最多直接展示的按钮数量，超出部分收进「更多」下拉 */
  showBtnCount?: number;
  /** 操作列：「更多」按钮文本，未配置时默认「更多」 */
  moreBtnText?: string;
  /** 单元格编辑配置 */
  editConfig?: TableColumnEditConfig;
  /** 自定义列注册时通过配置表单追加的字段（平铺存储） */
  [key: string]: unknown;
}

/** 渲染用列类型：在列配置基础上携带表格容器注入的运行时数据 */
export type TableColumnRender = TableColumn & {
  /** 列 dataModel 解析后的数据，由表格容器统一取数后注入，仅用于渲染，不落库 */
  options?: Record<string, any> | null;
};

export interface TableModelValue {
  size: string;
  showGridlines?: boolean;
  stripedRows?: boolean;
  emptyText?: string;
  emptyCellPlaceholder?: string;
  // 表格列配置
  columns: TableColumn[];
  // 操作列配置
  actionColumnConfig?: Pick<TableColumn, 'width' | 'align' | 'fixed' | 'id' | 'title' | 'tips'> & {
    showActionCount?: number;
    enable?: boolean;
  };
  // 页面按钮配置
  tableBtns?: ActionButton[];
  // 操作列按钮配置
  actionBtns?: ActionButton[];
  // 分页配置
  paginator?: boolean;
  rows?: number;
  pageField?: string;
  pageStartWith?: number;
  pageSizeField?: string;
  totalField?: string;
  alwaysShowPaginator?: boolean;
  paginatorPosition?:
    | 'top-left'
    | 'top-center'
    | 'top-right'
    | 'bottom-right'
    | 'bottom-center'
    | 'bottom-left'
    | 'bottom-left';
  pageLinkSize?: number;
  rowsPerPageOptions?: number[];
  paginatorTemplate?: number[];
  currentPageReportTemplate?: Field[];
}
