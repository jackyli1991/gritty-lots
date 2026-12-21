import { pickByResponseField, parseJson } from '@neural/shared/utils';
import { usePageNeuralStore } from '@neural/store';
import type { DataModelOptions, DataModelMode } from '@neural/types';
import type { QueryKey } from '@tanstack/vue-query';

import { fetchDataSource } from './fetch';
import { queryClient } from './queryClient';
import { dataKey, previewKey } from './queryKeys';

/**
 * 解析数据模型的类型
 * @param dataModel 数据模型配置
 * @returns 数据模型的类型
 * - custom：定义数据
 * - source：JSON 数据源实时解析 / HTTP 数据源发起请求
 * - reference：引用其他实体的数据，沿引用链解析到落点 raw，只取 raw 不套中间跳的 responseField
 */
export function resolveDataModelMode(dataModel?: DataModelOptions | null): DataModelMode | '' {
  if (!dataModel) return '';
  if (dataModel.mode) return dataModel.mode;
  if (dataModel.sourceId) return 'source';
  if (dataModel.customJson) return 'custom';
  if (dataModel.referenceId) return 'reference';
  return '';
}

/**
 * 按实体 id 读取配置中的 dataModel（页面 / 容器）
 * @param id 实体 id
 * @returns 数据模型配置，若不存在则返回 undefined
 */
export function resolveEntityDataModel(id: string): DataModelOptions | undefined {
  if (!id) return undefined;
  const store = usePageNeuralStore();
  const page = store.getPage(id);
  if (page) return page.props?.dataModel as DataModelOptions | undefined;
  const container = store.getContainer(id);
  if (container) return container.props?.dataModel as DataModelOptions | undefined;
  return undefined;
}

/**
 * 普通模式的宽松匹配前缀：dataKey 前 4 段 ['neural-data', referenceId, refMode, fourth]。
 * @param id 实体 id
 * @param model 数据模型配置
 * @returns 松松匹配前缀，若不存在则返回 null
 */
export function resolvePartialPrefix(id: string, model?: DataModelOptions | null): QueryKey | null {
  const refMode = resolveDataModelMode(model);
  if (!refMode || refMode === 'reference') return null;
  const prefix: QueryKey = ['neural-data', id, refMode];
  const targetId = refMode === 'source' ? model?.sourceId : model?.referenceId;
  return targetId ? [...prefix, targetId] : prefix;
}

/**
 * 引用模式的宽松匹配前缀：dataKey 前 4 段 ['neural-data', referenceId, refMode, fourth]。
 * 读取方按前缀匹配缓存实例，不区分 params / configHash，避免为拿同一份数据重复请求。
 * refMode / fourth 由被引用实体自身的 dataModel 推导；引用目标配置缺失时退化为 2 段前缀。
 * @param model 当前实体的数据模型配置
 * @returns 引用模式返回前缀，其余模式返回 null
 */
export function resolveReferencePrefix(model?: DataModelOptions | null): QueryKey | null {
  if (!model || resolveDataModelMode(model) !== 'reference' || !model.referenceId) return null;
  const referenceId = model.referenceId;
  const refModel = resolveEntityDataModel(referenceId);
  const refMode = resolveDataModelMode(refModel);
  if (!refMode) return ['neural-data', referenceId];
  const prefix: QueryKey = ['neural-data', referenceId, refMode];
  const targetId = refMode === 'source' ? refModel?.sourceId : refModel?.referenceId;
  return targetId ? [...prefix, targetId] : prefix;
}

/**
 * 按宽松前缀同步读取缓存
 * @param prefix 宽松匹配前缀
 * @param responseField 需要按路径提取的字段
 * @returns 命中前缀、最近更新且已有数据的一条；未命中返回 null
 */
export function readCachedDataByPrefix(prefix: QueryKey, responseField?: string): unknown {
  const [latest] = queryClient
    .getQueryCache()
    .findAll({ queryKey: prefix })
    .filter((query) => query.state.data !== undefined)
    .toSorted((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);
  if (!latest) return null;
  return pickByResponseField(latest.state.data, responseField) ?? null;
}

/**
 * 读取数据模型的数据（包含缓存和请求）。
 * 本函数会根据数据模型的类型，从缓存中读取或发起请求。
 * - 引用模式：按宽松前缀匹配被引用实体的任一缓存实例
 * - 发起请求：按实体 id 获取原始数据
 * @param entityId 实体 id（列 / 容器 / 页面）；引用模式不参与匹配
 * @param model 数据模型配置
 * @returns 已按 responseField 解析的缓存数据；未命中返回 null
 */
export async function resolveDataModelData(
  entityId: string,
  model?: DataModelOptions | null
): Promise<Record<string, any> | null> {
  if (!model) return null;
  const prefix = resolveReferencePrefix(model);
  if (prefix) {
    console.log('引用模式-宽松前缀-读取缓存', prefix);
    const cached = readCachedDataByPrefix(prefix, model?.responseField);
    if (cached !== null) return cached as Record<string, any>;
  }
  try {
    console.log('普通模式-按实体 id-发起请求', entityId, model);
    const raw = await queryClient.query({
      queryKey: dataKey(entityId, model),
      queryFn: ({ signal }) => fetchRaw(model, {}, signal),
    });
    return (pickByResponseField(raw, model.responseField) ?? null) as Record<string, any> | null;
  } catch {
    return null;
  }
}

/**
 * 取原始数据（不套当前实体的 responseField）。
 * 本函数不写任何本地状态，仅依赖 queryClient 做去重与缓存。
 * @param model 数据模型配置
 * @param params 数据模型参数
 * @param signal 取消信号
 * @param visited 已访问实体 id 集合，避免循环引用
 * @param force 强制刷新：引用模式下沿链跳过缓存，让落点实体重新请求
 * @returns 原始数据
 */
export async function fetchRaw(
  model: DataModelOptions | undefined,
  params: Record<string, unknown> = {},
  signal?: AbortSignal,
  visited: Set<string> = new Set(),
  force = false
): Promise<unknown> {
  const dataModel = model ?? {};
  const mode = resolveDataModelMode(dataModel);
  if (!mode) return null;

  // custom：解析 customJson
  if (mode === 'custom') {
    return parseJson(dataModel.customJson);
  }

  // reference：沿引用链解析到落点 raw，只取 raw 不套中间跳的 responseField
  if (mode === 'reference') {
    const referenceId = dataModel.referenceId;
    if (!referenceId || visited.has(referenceId)) return null;
    return resolveReferenceRawById(referenceId, signal, visited, params, force);
  }

  // source：JSON 数据源实时解析 / HTTP 数据源发起请求
  const source = usePageNeuralStore().dataSources.find((item) => item.id === dataModel.sourceId);
  if (!source) return null;
  // fetchDataSource 内部已应用数据源级 responseField
  return fetchDataSource(source, { ...dataModel.params, ...params } as Record<string, string>, {
    signal,
  });
}

/**
 * 解析引用链落点实体的 raw。
 * 命中 queryClient 缓存直接复用；未命中按规范 key 请求（同链多引用自动去重）。
 * @param id 引用实体 id
 * @param signal 取消信号
 * @param visited 已访问实体 id 集合，避免循环引用
 * @param params 透传给落点实体的取数参数
 * @param force 强制刷新：跳过缓存读取并沿链重新请求，让落点数据真正更新
 */
export async function resolveReferenceRawById(
  id: string,
  signal?: AbortSignal,
  visited: Set<string> = new Set(),
  params: Record<string, unknown> = {},
  force = false
): Promise<unknown> {
  if (!id || visited.has(id)) return null;
  visited.add(id);
  const model = resolveEntityDataModel(id);
  if (!model) return null;
  const key = dataKey(id, model, params);
  if (!force) {
    const cached = queryClient.getQueryData(key);
    if (cached !== undefined) return cached;
  }
  return queryClient.query({
    queryKey: key,
    queryFn: ({ signal: innerSignal }) =>
      fetchRaw(model, { ...model.params, ...params }, signal ?? innerSignal, visited, force),
    ...(force ? { staleTime: 0 } : {}),
  });
}

let previewSeq = 0;

/**
 * 一次性预览取数：独立 key、不复用、不污染真实实体缓存。
 * 用于 tableCells 的列配置回调与 dataSourcePicker 的预览弹窗。
 */
export async function fetchPreviewData(model: DataModelOptions | undefined): Promise<unknown> {
  const id = `preview-${Date.now()}-${++previewSeq}`;
  const raw = await queryClient.query({
    queryKey: previewKey(id),
    queryFn: ({ signal }) => fetchRaw(model, {}, signal, new Set()),
    staleTime: 0,
    gcTime: 10_000,
    retry: 0,
  });
  return pickByResponseField(raw, model?.responseField);
}
