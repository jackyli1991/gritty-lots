import { pickByResponseField, parseJson } from '@neural/shared/utils';
import { usePageNeuralStore } from '@neural/store';
import type { DataModelOptions, PageDataSourceItem } from '@neural/types';
import type { QueryKey } from '@tanstack/vue-query';

import { fetchDataSource } from './fetch';
import { queryClient } from './queryClient';
import {
  matchesQueryPrefix,
  previewKey,
  resolvedTargetKey,
  resolveTargetPrefix,
} from './queryKeys';
import { effectiveContext, type ReferenceContext } from './referenceContext';
import { resolveDataModelMode, resolveDataTarget, type ResolvedDataTarget } from './resolveTarget';

export {
  resolveDataModelMode,
  resolveEntityDataModel,
  resolvePageDataSource,
  resolveDataTarget,
  type ResolvedDataTarget,
  type LandingMode,
} from './resolveTarget';
export { resolveTargetPrefix } from './queryKeys';

/**
 * 任意模式的宽松匹配前缀（页面数据源 / 实体数据源 / 引用落点）。
 * 忽略 config 与 params，用于命中同一落点的任意缓存实例。
 */
export function resolvePartialPrefix(
  id: string,
  model?: DataModelOptions | null,
  context?: ReferenceContext
): QueryKey | null {
  const target = resolveDataTarget(id, model, {}, context);
  return target ? resolveTargetPrefix(target) : null;
}

/**
 * 引用模式的宽松匹配前缀：由被引用落点推导，供缓存订阅判断是否与某列相关。
 * @param model 当前实体的数据模型配置
 * @param context 相对引用符号解析上下文
 */
export function resolveReferencePrefix(
  model?: DataModelOptions | null,
  context?: ReferenceContext
): QueryKey | null {
  if (!model || resolveDataModelMode(model) !== 'reference') return null;
  const target = resolveDataTarget('', model, {}, context);
  return target ? resolveTargetPrefix(target) : null;
}

/**
 * 按宽松前缀同步读取缓存中的原始数据（未套 responseField）。
 * 命中多个实例时取最近更新的一条；未命中返回 null。
 */
export function readCachedRawByPrefix(prefix: QueryKey): unknown {
  const [latest] = queryClient
    .getQueryCache()
    .findAll({
      predicate: (query) =>
        query.state.status === 'success' &&
        query.state.data !== undefined &&
        matchesQueryPrefix(query.queryKey, prefix),
    })
    .toSorted((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);
  return latest ? latest.state.data : null;
}

/**
 * 按宽松前缀同步读取缓存，并按路径提取字段。
 * @param prefix 宽松匹配前缀
 * @param responseField 需要按路径提取的字段（reference / source / custom 均生效）
 * @returns 命中前缀、最近更新且已有数据的一条；未命中返回 null
 */
export function readCachedDataByPrefix(prefix: QueryKey, responseField?: string): unknown {
  const raw = readCachedRawByPrefix(prefix);
  if (raw === null) return null;
  return pickByResponseField(raw, responseField) ?? null;
}

/** 按落点配置真正取数：custom 解析 JSON，source 走 fetchDataSource（已套数据源级 responseField） */
export async function fetchTargetRaw(
  target: ResolvedDataTarget,
  options: { signal?: AbortSignal } = {}
): Promise<unknown> {
  const model = target.model;
  if (target.mode === 'custom') {
    return parseJson(model.customJson);
  }
  const source = usePageNeuralStore().dataSources.find((item) => item.id === target.sourceId);
  if (!source) return null;
  return fetchDataSource(source, target.params as Record<string, string>, {
    signal: options.signal,
  });
}

export interface FetchRawOptions {
  /** 取数归属实体 id（容器 / 列 / 页面 id） */
  entityId?: string;
  /** 额外请求参数，覆盖配置中的 params */
  params?: Record<string, unknown>;
  signal?: AbortSignal;
  /** 相对引用符号解析上下文；缺省时回退到 store 上下文 */
  context?: ReferenceContext;
  /** 已访问落点集合，避免循环引用 */
  visited?: Set<string>;
  /** 强制刷新，跳过缓存读取 */
  force?: boolean;
  /** 优先命中缓存：引用模式下避免重复请求 */
  preferCache?: boolean;
}

/**
 * 取原始数据（不套当前实体的 responseField）。
 * - 先把 dataModel 解析到唯一落点（页面数据源项或实体自身 dataModel）
 * - preferCache 时按落点前缀复用已有缓存实例，避免页面 immediate 数据与引用重复请求
 * - 本函数不写任何本地状态，仅依赖 queryClient 做去重与缓存
 */
export async function fetchRaw(
  model: DataModelOptions | undefined,
  options: FetchRawOptions = {}
): Promise<unknown> {
  const {
    entityId = '',
    params = {},
    signal,
    context = effectiveContext(),
    visited = new Set<string>(),
    force = false,
    preferCache = false,
  } = options;
  const target = resolveDataTarget(entityId, model, params, context, visited);
  if (!target) return null;
  if (preferCache && !force) {
    const cached = readCachedRawByPrefix(resolveTargetPrefix(target));
    if (cached !== null) return cached;
  }
  return fetchTargetRaw(target, { signal });
}

/**
 * 加载页面级数据源项（immediate 立即调用 / 引用时按需调用共用）。
 * 以 (pageId, sourceId, params) 为规范缓存键，所有 @page 引用指向同一落点。
 */
export async function fetchPageDataSource(
  pageId: string,
  item: PageDataSourceItem,
  options: { signal?: AbortSignal; force?: boolean; preferCache?: boolean } = {}
): Promise<unknown> {
  const mode = resolveDataModelMode(item);
  if (!mode || mode === 'reference') return null;
  const target: ResolvedDataTarget = {
    kind: 'pageSource',
    entityId: pageId,
    mode,
    sourceId: item.sourceId ?? '',
    model: item,
    params: { ...item.params },
    reference: false,
  };
  if (options.preferCache && !options.force) {
    const cached = readCachedRawByPrefix(resolveTargetPrefix(target));
    if (cached !== null) return cached;
  }
  return queryClient.query({
    queryKey: resolvedTargetKey(target),
    queryFn: ({ signal }) => fetchTargetRaw(target, { signal: options.signal ?? signal }),
    ...(options.force ? { staleTime: 0 } : {}),
  });
}

export interface ResolveDataModelDataOptions {
  /** 额外请求参数，覆盖落点配置中的 params */
  params?: Record<string, unknown>;
  /** 相对引用符号解析上下文 */
  context?: ReferenceContext;
  /** 强制刷新：跳过缓存读取 */
  force?: boolean;
}

/**
 * 读取数据模型的数据（包含缓存和请求）。
 * - 优先按落点宽松前缀命中缓存（页面 immediate 加载 / 其他容器的引用实例均可复用）
 * - 未命中时按规范 key 请求，由 queryClient 去重
 * - 最终按当前实体的 responseField 解析（reference / source / custom 均生效）
 * @param entityId 实体 id（列 / 容器 / 页面）
 * @param model 数据模型配置
 * @returns 已按 responseField 解析的数据；未命中返回 null
 */
export async function resolveDataModelData(
  entityId: string,
  model?: DataModelOptions | null,
  options: ResolveDataModelDataOptions = {}
): Promise<Record<string, any> | null> {
  if (!model) return null;
  const context = options.context ?? effectiveContext();
  const params = options.params ?? {};
  const target = resolveDataTarget(entityId, model, params, context);
  if (!target) return null;

  if (!options.force) {
    const cached = readCachedDataByPrefix(resolveTargetPrefix(target), model.responseField);
    if (cached !== null) return cached as Record<string, any>;
  }
  try {
    const raw = await queryClient.query({
      queryKey: resolvedTargetKey(target),
      queryFn: ({ signal }) => fetchTargetRaw(target, { signal }),
      ...(options.force ? { staleTime: 0 } : {}),
    });
    return (pickByResponseField(raw, model.responseField) ?? null) as Record<string, any> | null;
  } catch {
    return null;
  }
}

let previewSeq = 0;

/**
 * 一次性预览取数：独立 key、不复用、不污染真实实体缓存。
 * 用于 tableCells 的列配置回调与 dataSourcePicker 的预览弹窗。
 */
export async function fetchPreviewData(
  model: DataModelOptions | undefined,
  options: { context?: ReferenceContext; params?: Record<string, unknown> } = {}
): Promise<unknown> {
  const id = `preview-${Date.now()}-${++previewSeq}`;
  const raw = await queryClient.query({
    queryKey: previewKey(id),
    queryFn: ({ signal }) =>
      fetchRaw(model, {
        signal,
        params: options.params,
        context: options.context,
        preferCache: true,
      }),
    staleTime: 0,
    gcTime: 10_000,
    retry: 0,
  });
  return pickByResponseField(raw, model?.responseField);
}
