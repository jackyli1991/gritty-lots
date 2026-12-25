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

export interface FetchContainerDataOptions {
  /** 取数归属实体 id（容器 / 列 / 页面 id） */
  entityId?: string;
  /** 额外请求参数，覆盖落点配置中的 params */
  params?: Record<string, unknown>;
  signal?: AbortSignal;
  /** 相对引用符号解析上下文；缺省时回退到 store 上下文 */
  context?: ReferenceContext;
  /** 已访问落点集合，避免循环引用 */
  visited?: Set<string>;
  /** 强制刷新：跳过缓存读取，按落点重新请求 */
  force?: boolean;
  /** 优先按落点宽松前缀命中已有缓存（默认 true） */
  preferCache?: boolean;
  /** 是否按当前实体的 responseField 解析返回值（默认 true） */
  applyResponseField?: boolean;
  /**
   * 请求方式（默认 'query'）：
   * - 'query'：经 queryClient 按落点规范 key 请求，写入共享缓存并去重，失败返回 null
   * - 'direct'：直接请求落点，不写入共享缓存，失败向上抛出（供 useQuery queryFn / 预览使用）
   */
  requestMode?: 'query' | 'direct';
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

/** 按落点配置真正取数：custom 解析 JSON，source 走 fetchDataSource（已套数据源级 responseField） */
export async function fetchTargetRaw(
  target: ResolvedDataTarget,
  options: { signal?: AbortSignal } = {}
): Promise<unknown> {
  const model = target.model;
  if (target.mode === 'custom') {
    try {
      return parseJson(model.customJson);
    } catch {
      return null;
    }
  }
  const source = usePageNeuralStore().dataSources.find((item) => item.id === target.sourceId);
  if (!source) return null;
  return fetchDataSource(source, target.params as Record<string, string>, {
    signal: options.signal,
  });
}

/**
 * 取数统一入口：容器 / 列 / 页面的 dataModel 均走此方法。
 * - 先把 dataModel 解析到唯一落点（页面数据源项或实体自身 dataModel）
 * - preferCache 时按落点前缀复用已有缓存实例，避免页面 immediate 数据与引用重复请求
 * - 未命中时按 requestMode 请求落点
 * - applyResponseField 时按当前实体的 responseField 解析返回值
 */
export async function fetchContainerData(
  model?: DataModelOptions | null,
  options: FetchContainerDataOptions = {}
): Promise<unknown> {
  if (!model) return null;
  const {
    entityId = '',
    params = {},
    signal,
    context = effectiveContext(),
    visited = new Set<string>(),
    force = false,
    preferCache = true,
    applyResponseField = true,
    requestMode = 'query',
  } = options;

  const target = resolveDataTarget(entityId, model, params, context, visited);
  if (!target) return null;

  /** 按当前实体的 responseField 解析返回值；不解析时返回原始数据 */
  const resolveResult = (raw: unknown): unknown => {
    if (!applyResponseField) return raw;
    return pickByResponseField(raw, model.responseField) ?? null;
  };

  if (preferCache && !force) {
    const cached = readCachedRawByPrefix(resolveTargetPrefix(target));
    if (cached !== null) {
      const result = resolveResult(cached);
      // query 模式解析为空时继续按规范 key 请求；direct 模式保留原始结果语义
      if (requestMode === 'direct' || (result !== null && result !== undefined)) {
        return result;
      }
    }
  }

  if (requestMode === 'direct') {
    return fetchTargetRaw(target, { signal });
  }

  try {
    const raw = await queryClient.query({
      queryKey: resolvedTargetKey(target),
      queryFn: ({ signal: querySignal }) => fetchTargetRaw(target, { signal: querySignal }),
      ...(force ? { staleTime: 0 } : {}),
    });
    return resolveResult(raw);
  } catch {
    return null;
  }
}

/**
 * 加载页面级数据源项（immediate 立即调用 / 引用时按需调用共用）。
 * 以 (pageId, sourceId, params) 为规范缓存键，所有 `@page` 引用指向同一落点。
 */
export async function fetchPageData(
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
  return queryClient.query({
    queryKey: previewKey(id),
    queryFn: ({ signal }) =>
      fetchContainerData(model, {
        signal,
        params: options.params,
        context: options.context,
        preferCache: true,
        applyResponseField: true,
        requestMode: 'direct',
      }),
    staleTime: 0,
    gcTime: 10_000,
    retry: 0,
  });
}
