import { REFERENCE_SCOPES } from '@neural/data/const';
import { usePageNeuralStore } from '@neural/store';
import type { DataModelMode, DataModelOptions, PageDataSourceItem } from '@neural/types';

import { effectiveContext, resolveReferenceScope, type ReferenceContext } from './referenceContext';

/** 落点模式：引用符号解析后一定收敛到 source / custom */
export type LandingMode = Exclude<DataModelMode, 'reference'>;

/** 解析后的取数落点：拥有唯一的缓存寻址信息，与引用层级无关 */
export interface ResolvedDataTarget {
  /** 缓存归属类型：页面数据源项 / 实体自身 dataModel */
  kind: 'pageSource' | 'entity';
  /** 归属实体 id：pageSource 为 pageId，entity 为容器 / 列 id */
  entityId: string;
  /** 落点取数方式 */
  mode: LandingMode;
  /** 落点数据源 id（页面自定义数据源为其生成的 sourceId，容器自定义模式为空） */
  sourceId: string;
  /** 落点配置（页面数据源项或容器 dataModel） */
  model: DataModelOptions;
  /** 最终请求参数 */
  params: Record<string, unknown>;
  /** 是否由引用模式解析而来（引用模式优先命中缓存） */
  reference: boolean;
}

/**
 * 解析数据模型的类型
 * @param dataModel 数据模型配置
 * @returns 数据模型的类型，缺省时按已有字段推断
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
 * 按实体 id 读取配置中的 dataModel（容器 / 历史页面配置）
 * 页面数据源已迁移至 props.dataSourceList，此处仅用于兼容历史绝对 id 引用。
 */
export function resolveEntityDataModel(id: string): DataModelOptions | undefined {
  if (!id) return undefined;
  const store = usePageNeuralStore();
  const page = store.getPage(id);
  if (page)
    return (page.props as Record<string, any> | undefined)?.dataModel as
      | DataModelOptions
      | undefined;
  const container = store.getContainer(id);
  if (container) return container.props?.dataModel as DataModelOptions | undefined;
  return undefined;
}

/** 按 pageId + sourceId 查找页面级 props.dataSourceList 中的数据源项 */
export function resolvePageDataSource(
  pageId: string,
  sourceId?: string
): PageDataSourceItem | undefined {
  if (!pageId || !sourceId) return undefined;
  const list = usePageNeuralStore().getPage(pageId)?.props?.dataSourceList ?? [];
  return list.find((item) => item.sourceId === sourceId);
}

/**
 * 把任意 dataModel 解析成唯一取数落点。
 * - source / custom：落点为当前实体自身
 * - reference + @page：落点为当前页面 props.dataSourceList 中 referenceId 对应的数据源项
 * - reference + @current：落点为宿主容器的 dataModel（可继续解析到页面数据源）
 * - 历史绝对 id：回退到页面 / 容器的 dataModel 以保持兼容
 */
export function resolveDataTarget(
  entityId: string,
  model?: DataModelOptions | null,
  params: Record<string, unknown> = {},
  context: ReferenceContext = effectiveContext(),
  visited: Set<string> = new Set()
): ResolvedDataTarget | null {
  if (!model) return null;
  const mode = resolveDataModelMode(model);
  if (!mode) return null;

  if (mode !== 'reference') {
    return {
      kind: 'entity',
      entityId,
      mode,
      sourceId: mode === 'source' ? (model.sourceId ?? '') : '',
      model,
      params: { ...model.params, ...params },
      reference: false,
    };
  }

  const scope = model.referScope;
  const referenceId = model.referenceId ?? '';

  if (scope === REFERENCE_SCOPES.page) {
    const pageId = resolveReferenceScope(scope, context);
    if (!pageId || !referenceId) return null;
    const item = resolvePageDataSource(pageId, referenceId);
    if (!item) return null;
    const itemMode = resolveDataModelMode(item);
    if (!itemMode || itemMode === 'reference') return null;
    const visitKey = `pageSource:${pageId}:${referenceId}`;
    if (visited.has(visitKey)) return null;
    visited.add(visitKey);
    return {
      kind: 'pageSource',
      entityId: pageId,
      mode: itemMode,
      sourceId: item.sourceId ?? '',
      model: item,
      params: { ...item.params, ...params },
      reference: true,
    };
  }

  if (scope === REFERENCE_SCOPES.current) {
    const containerId = resolveReferenceScope(scope, context);
    if (!containerId) return null;
    const visitKey = `entity:${containerId}`;
    if (visited.has(visitKey)) return null;
    const container = usePageNeuralStore().getContainer(containerId);
    const containerModel = container?.props?.dataModel as DataModelOptions | undefined;
    if (!containerModel) return null;
    visited.add(visitKey);
    const target = resolveDataTarget(containerId, containerModel, params, context, visited);
    return target ? { ...target, reference: true } : null;
  }

  // 兼容历史绝对 id 引用
  const absoluteId = resolveReferenceScope(scope, context) || referenceId;
  if (!absoluteId) return null;
  const visitKey = `entity:${absoluteId}`;
  if (visited.has(visitKey)) return null;
  const landingModel = resolveEntityDataModel(absoluteId);
  if (!landingModel) return null;
  visited.add(visitKey);
  const target = resolveDataTarget(absoluteId, landingModel, params, context, visited);
  return target ? { ...target, reference: true } : null;
}
