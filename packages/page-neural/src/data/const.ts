import type { GraphEntityType, ReferenceScope } from '@neural/types';

// 容器子类型
export const containerSubTypes = {
  table: 'table', // 表格容器
  form: 'form', // 表单容器
  drawer: 'drawer', // 抽屉容器
  tabs: 'tabs', // Tabs容器
  normal: 'normal', // 普通容器
};

// 容器子类型名称
export const containerSubTypeNames = {
  table: '表格', // 表格容器
  form: '表单', // 表单容器
  drawer: '抽屉', // 抽屉容器
  tabs: 'Tabs', // Tabs容器
  normal: '普通', // 普通容器
};

// 节点类型
export const nodeTypes: Record<string, GraphEntityType> = {
  page: 'page', // 页面
  layout: 'layout', // 布局
  container: 'container', // 容器
  node: 'node', // 节点
  edge: 'edge', // 边
  column: 'column', // 表格列
  button: 'button', // 按钮
  data: 'data', // 数据
  action: 'action', // 动作
  confirmButton: 'confirmButton', // 确认按钮
  cancelButton: 'cancelButton', // 取消按钮
};

// 节点类型名称
export const nodeTypeNames = {
  page: '页面',
  layout: '布局',
  container: '容器',
  node: '节点',
  edge: '边',
  column: '表格列',
  button: '按钮',
  data: '数据',
  action: '动作',
};

// 引用作用域
export const REFERENCE_SCOPES: Record<string, ReferenceScope> = {
  page: '@page', // 当前页面
  current: '@current', // 当前容器
};
