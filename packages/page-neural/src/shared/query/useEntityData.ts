import { pickByResponseField, getExtraFromRaw } from '@neural/shared/utils';
import type { Container, DataModelOptions, Page } from '@neural/types';
import type { TableColumn } from '@neural/types/table';
import { useQuery } from '@tanstack/vue-query';
import type { QueryKey } from '@tanstack/vue-query';
import { useDebounceFn } from '@vueuse/core';
import type { ComputedRef, MaybeRefOrGetter } from 'vue';
import { computed, shallowRef, toValue, watch } from 'vue';

import { fetchRaw } from './dataFetcher';
import { queryClient } from './queryClient';
import { dataKey } from './queryKeys';

type Entity = Container | Page | TableColumn | undefined;

export interface UseEntityDataOptions {
  /** dataModel 变化后是否自动重新取数（默认 true） */
  autoRefresh?: boolean;
  /** 配置态连续编辑的防抖时间，默认 300ms */
  debounceMs?: number;
  /** 请求参数，会覆盖 dataModel.params 的同名字段 */
  params?: MaybeRefOrGetter<Record<string, any>>;
}

export interface FetchDataOptions {
  /** 强制刷新：即使数据仍在 staleTime 内也重新请求 */
  force?: boolean;
}

export interface UseEntityDataReturn {
  /** 已按 responseField 解析的数据 */
  data: ComputedRef<any>;
  /** 未套 responseField 的原始数据（引用模式为引用链落点 raw） */
  raw: ComputedRef<unknown>;
  /** 是否有请求在飞行中（含后台刷新） */
  loading: ComputedRef<boolean>;
  /** 最近一次请求错误；错误不会写入缓存 */
  error: ComputedRef<unknown>;
  /** 手动取数；override 会覆盖内层 params（用于翻页等） */
  fetchData: (override?: Record<string, any>, options?: FetchDataOptions) => Promise<void>;
  /** 从 raw 按路径取额外字段（如 total） */
  getExtraFieldData: (field: string) => any;
}

/**
 * 实例级数据订阅：对外接口与旧 useData 三件套一致，内部改用 TanStack Query 缓存。
 * 数据寻址完全由 queryKey 决定，与组件树、provide/inject 无关。
 */
export function useEntityData(
  entity: MaybeRefOrGetter<Entity>,
  options: UseEntityDataOptions = {}
): UseEntityDataReturn {
  const { autoRefresh = true, debounceMs = 300 } = options;

  const entityId = computed(() => toValue(entity)?.id ?? '');
  const dataModel = computed<DataModelOptions>(() => {
    const current = toValue(entity) as any;
    return (current?.props?.dataModel ?? current?.dataModel ?? {}) as DataModelOptions;
  });
  const baseParams = computed<Record<string, any>>(() =>
    options.params ? (toValue(options.params) ?? {}) : {}
  );

  /**
   * 用 dataModel 快照作为取数依据：配置态连续编辑时防抖后再更新快照，
   * 避免每敲一个字符就发一次请求。responseField 仍实时读取，仅影响解析、不换 key。
   * 注意：首次从「空配置」变为「有效配置」时立即更新（不走防抖），
   * 避免 render onMounted 注入数据后还要等 debounceMs 才发出首请求。
   */
  const activeModel = shallowRef<DataModelOptions>(dataModel.value);
  const updateActiveModel = useDebounceFn(() => {
    activeModel.value = dataModel.value;
  }, debounceMs);
  if (autoRefresh) {
    watch(
      dataModel,
      () => {
        const prevEmpty = !activeModel.value || Object.keys(activeModel.value).length === 0;
        if (prevEmpty) {
          // 注入首份配置：立即同步，保证首屏数据不延迟
          activeModel.value = dataModel.value;
        } else {
          updateActiveModel();
        }
      },
      { deep: true }
    );
  }

  /** 手动 fetchData 传入的覆盖参数（翻页等），持续生效直到下次覆盖 */
  const paramOverride = shallowRef<Record<string, any>>({});
  const allParams = computed(() => ({ ...baseParams.value, ...paramOverride.value }));

  const queryKey = computed<QueryKey>(() =>
    dataKey(entityId.value, activeModel.value, allParams.value)
  );

  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchRaw(activeModel.value, allParams.value, signal),
    enabled: computed(() => !!entityId.value && autoRefresh),
  });

  const raw = computed(() => query.data.value ?? null);
  const data = computed(() => pickByResponseField(raw.value, dataModel.value.responseField));
  const loading = computed(() => query.isFetching.value);
  const error = computed(() => query.error.value);

  async function fetchData(
    override: Record<string, any> = {},
    loadOptions: FetchDataOptions = {}
  ): Promise<void> {
    if (!entityId.value) return;
    paramOverride.value = { ...override };
    const key = dataKey(entityId.value, activeModel.value, allParams.value);
    const force = loadOptions.force === true;
    await queryClient.query({
      queryKey: key,
      queryFn: ({ signal }) =>
        fetchRaw(activeModel.value, allParams.value, signal, undefined, force),
      ...(force ? { staleTime: 0 } : {}),
    });
  }

  function getExtraFieldData(field: string) {
    return getExtraFromRaw(raw.value, field);
  }

  return { data, raw, loading, error, fetchData, getExtraFieldData };
}
