import { pickByResponseField, parseJson } from '@neural/shared/utils';
import { usePageNeuralStore } from '@neural/store';
import type { DataModelOptions, DataModelMode } from '@neural/types';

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

/**
 * 同步读取实体已解析数据（用于非组件 setup 场景，如图编辑器的字段推导）。
 * 先按规范 key 精确读取；未命中时在同一实体的缓存中找任意实例（如带翻页参数的表格）。
 */
export function fetchEntityDataSync(
  entityId: string,
  model: DataModelOptions | undefined,
  params: Record<string, unknown> = {}
): unknown {
  if (!entityId) return null;
  const key = dataKey(entityId, model, params);
  let raw = queryClient.getQueryData(key);
  if (raw === undefined) {
    const candidates = queryClient.getQueryCache().findAll({ queryKey: ['neural-data', entityId] });
    for (const query of candidates) {
      const data = query.state.data;
      if (data !== undefined) {
        raw = data;
        break;
      }
    }
  }
  if (raw === undefined || raw === null) return null;
  return pickByResponseField(raw, model?.responseField);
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
