import { usePageNeuralStore } from '@neural/store';
import type { DataModelOptions, DataSource } from '@neural/types';
import type { QueryKey } from '@tanstack/vue-query';

import type { ReferenceContext } from './referenceContext';
import { resolveDataTarget, type ResolvedDataTarget } from './resolveTarget';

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
 * 落点配置指纹：包含数据源定义、自定义 JSON 与配置自身声明的 params。
 * 配置变更时指纹变化，确保宽松前缀也不会命中旧配置的缓存；
 * 运行时额外传入的参数（如分页）不进指纹，以便复用同一配置的其它实例。
 */
export function targetConfigHash(target: ResolvedDataTarget): string {
  const source =
    target.mode === 'source'
      ? usePageNeuralStore().dataSources.find((item) => item.id === target.sourceId)
      : undefined;
  return stableHash({
    customJson: target.model.customJson ? stableHash(target.model.customJson) : '',
    ownParams: stableHash(target.model.params ?? {}),
    source: sourceFingerprint(source),
  });
}

function targetDescriptor(target: ResolvedDataTarget): Record<string, unknown> {
  return {
    kind: target.kind,
    entityId: target.entityId,
    mode: target.mode,
    target: target.sourceId,
    config: targetConfigHash(target),
  };
}

/** 落点宽松前缀：忽略运行时 params，命中同一配置的任意缓存实例 */
export function resolveTargetPrefix(target: ResolvedDataTarget): QueryKey {
  return ['neural-data', targetDescriptor(target)];
}

/**
 * 落点数据的唯一寻址键：命名空间 + 自描述对象段。
 * - 引用模式在生成 key 前已解析到页面数据源或宿主容器，天然与直接加载共享同一缓存实例。
 * - responseField 刻意不进 key：改字段只触发解析重算，不发请求。
 * - 调用方应传入已解析上下文，否则回退到 store 上下文（编辑态）。
 */
export function resolvedTargetKey(target: ResolvedDataTarget): QueryKey {
  return [
    'neural-data',
    {
      ...targetDescriptor(target),
      params: stableHash(target.params),
    },
  ];
}

/**
 * 实体数据的唯一寻址键：先解析 dataModel 落点，再生成规范 key。
 * @param entityId 实体 id（容器 / 列 / 页面）；引用模式下由落点替换
 * @param model 数据模型配置
 * @param params 额外请求参数，覆盖配置中的 params
 * @param context 相对引用符号解析上下文
 */
export function dataKey(
  entityId: string,
  model?: DataModelOptions | null,
  params: Record<string, unknown> = {},
  context?: ReferenceContext
): QueryKey {
  const target = resolveDataTarget(entityId, model, params, context);
  if (!target) return ['neural-data', { kind: 'none', entityId }];
  return resolvedTargetKey(target);
}

/**
 * 对象段前缀匹配：prefix 的每个字段（含对象段内的字段）都能在 key 中对应相等。
 * 供 TanStack findAll 之外的手动匹配场景使用（如缓存订阅过滤）。
 */
export function matchesQueryPrefix(key: QueryKey, prefix: QueryKey): boolean {
  if (key[0] !== prefix[0]) return false;
  const keyDesc = key[1];
  const prefixDesc = prefix[1];
  if (prefixDesc === undefined) return true;
  if (typeof prefixDesc !== 'object' || prefixDesc === null) return keyDesc === prefixDesc;
  if (typeof keyDesc !== 'object' || keyDesc === null) return false;
  const keyRecord = keyDesc as Record<string, unknown>;
  return Object.entries(prefixDesc).every(([field, value]) => keyRecord[field] === value);
}

/**
 * 预览专用键：每次预览生成唯一 id，避免污染真实实体缓存，
 * 也消除旧实现里固定 __data-source-preview__ 键互相覆盖的问题。
 */
export function previewKey(id: string): QueryKey {
  return ['neural-preview', id];
}
