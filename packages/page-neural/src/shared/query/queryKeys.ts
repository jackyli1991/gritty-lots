import { usePageNeuralStore } from '@neural/store';
import type { DataModelOptions, DataSource } from '@neural/types';
import type { QueryKey } from '@tanstack/vue-query';

import { resolveDataModelMode } from './dataFetcher';

/**
 * 稳定序列化：对象键排序后再序列化，保证 {a,b} 与 {b,a} 得到相同结果。
 * 只处理配置中的普通对象 / 数组 / 原始值。
 */
function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .toSorted()
    .map((key) => `${JSON.stringify(key)}:${stableSerialize(record[key])}`)
    .join(',')}}`;
}

/** 32 位哈希，避免把大段 JSON / customJson 直接作为缓存键 */
export function stableHash(value: unknown): string {
  const text = stableSerialize(value);
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return `${(hash >>> 0).toString(36)}:${text.length}`;
}

/**
 * 数据源定义指纹。
 * 必须包含 url / json / headers / params / responseField 等定义本身，
 * 否则改了数据源配置不会触发重取（沿用旧 buildFetchKey 的正确做法）。
 */
function sourceFingerprint(source?: DataSource): string {
  if (!source) return '';
  return stableHash({
    type: source.type,
    method: source.method ?? '',
    url: source.url ?? '',
    json: source.json ? stableHash(source.json) : '',
    headers: source.headers ?? {},
    params: source.params ?? {},
    responseField: source.responseField ?? '',
  });
}

/**
 * 实体数据的唯一寻址键（七段数组，全为原始值，交给 TanStack 稳定哈希）。
 * - 相同 key 天然共享，不同 key 天然隔离：串台在寻址层被消除。
 * - responseField 刻意不进 key：改字段只触发 select 重算，不发请求。
 */
export function dataKey(
  entityId: string,
  model?: DataModelOptions | null,
  params: Record<string, unknown> = {}
): QueryKey {
  const dataModel = model ?? {};
  const mode = resolveDataModelMode(dataModel) || 'none';
  const source =
    mode === 'source'
      ? usePageNeuralStore().dataSources.find((item) => item.id === dataModel.sourceId)
      : undefined;
  const configHash = stableHash({
    referenceId: dataModel.referenceId ?? '',
    sourceId: dataModel.sourceId ?? '',
    customJson: dataModel.customJson ? stableHash(dataModel.customJson) : '',
    source: sourceFingerprint(source),
  });
  const mergedParams = { ...dataModel.params, ...params };
  return [
    'neural-data',
    entityId,
    mode,
    mode === 'source' ? dataModel.sourceId : dataModel.referenceId,
    configHash,
    stableHash(mergedParams),
    'raw',
  ];
}

/**
 * 预览专用键：每次预览生成唯一 id，避免污染真实实体缓存，
 * 也消除旧实现里固定 __data-source-preview__ 键互相覆盖的问题。
 */
export function previewKey(id: string): QueryKey {
  return ['neural-preview', id, 'raw'];
}
