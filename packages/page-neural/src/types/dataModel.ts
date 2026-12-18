/** 数据模型的获取方式，与 shared/query/fetch 保持一致 */
export type DataModelMode = 'reference' | 'source' | 'custom';

/** 数据模型配置的扁平字段（共享定义，避免 query/fetch ↔ store 循环依赖） */
export interface DataModelOptions {
  /** 获取方式；缺省时按已有字段推断 */
  mode?: DataModelMode;
  /** 引用模式：来源页面 / 容器 / 节点 id */
  referenceId?: string;
  /** 数据源模式：数据源 id */
  sourceId?: string;
  /** 数据源模式：请求参数 */
  params?: Record<string, string>;
  /** 引用 / 数据源模式：响应字段路径 */
  responseField?: string;
  /** 自定义模式：JSON 字符串 */
  customJson?: string;
}
