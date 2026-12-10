import { getObjectValueByPath } from '@neural/shared/utils';
import { useDataSourceStore } from '@neural/store/dataSource';
import type { DataModelOptions } from '@neural/types';
import type { Container, Page } from '@neural/types';
import type { TableColumn } from '@neural/types/table';
import { useDebounceFn } from '@vueuse/core';
import { isFunction } from 'lodash-es';
import type { ComputedRef, Ref } from 'vue';
import { computed, ref, unref, watch } from 'vue';

interface UseDataOptions {
  /** 是否自动监听 dataModel 变化并加载数据（默认 true）,用于页面配置时实时触发预览 */
  autoRefresh?: boolean;
  /** 防抖等待时间，毫秒，默认 300 */
  debounceMs?: number;
  /** 初始请求参数，会覆盖 dataModel.params 的同名字段 */
  params?: Record<string, any> | (() => Record<string, any>);
}

interface FetchDataOptions {
  /** 是否强制刷新数据；reference 模式会沿引用链重新请求被引用实体的数据 */
  force?: boolean;
}

interface UseFetchDataReturn {
  /** 数据加载中状态 */
  loading: Ref<boolean>;
  /** 手动触发一次数据加载（会写入统一数据源 store），params 会覆盖 dataModel.params 的同名字段 */
  fetchData: (params?: Record<string, any>, options?: FetchDataOptions) => Promise<void>;
}

interface UseApplyDataReturn {
  /** 已解析的数据（从 store 缓存中读取并按 responseField 转换，无缓存时为 null） */
  data: ComputedRef<Record<string, unknown> | null>;
  /** 提取额外字段数据的函数：按 extraField 从原始响应数据中提取 */
  getExtraFieldData: (extraField: string) => any;
}

/**
 * 容器数据应用
 * - 监听 dataModel 变化，自动加载数据。
 * - 支持手动触发数据加载，会写入统一数据源 store。
 */
export function useApplyData(container: Container | TableColumn | Page): UseApplyDataReturn {
  const dataSourceStore = useDataSourceStore();

  /** 实体id */
  const originId = computed(() => container?.id || '');

  /** 实体数据模型 */
  const dataModel = computed<DataModelOptions>(
    () =>
      unref((container as Container)?.props?.dataModel || (container as TableColumn)?.dataModel) ??
      {}
  );

  /** 获取数据 */
  const data = computed(() => dataSourceStore.applyDataByModel(originId.value, dataModel.value));

  /**
   * 从原始响应数据中按 extraField 提取额外字段（如 total）
   * 原始数据不做 responseField 解析，字段路径支持 a.b 形式
   */
  function getExtraFieldData(extraField: string): any {
    if (!extraField) return null;
    const raw = dataSourceStore.getRawData(originId.value);
    if (!raw || typeof raw !== 'object') return null;
    return getObjectValueByPath(raw as Record<string, unknown>, extraField);
  }

  return {
    data,
    getExtraFieldData,
  };
}

/**
 * 容器数据请求函数。
 * - 默认启用防抖 + 竞态保护 + 立即执行；
 * - 监听 dataModel 变化，自动加载数据。
 * - 可配置 autoRefresh、debounceMs、params 等选项。
 */
export function useFetchData(
  container: Container | Page | undefined,
  options: UseDataOptions = {}
): UseFetchDataReturn {
  const { autoRefresh = true, debounceMs = 300, params: initialParams } = options;
  const dataSourceStore = useDataSourceStore();

  /** 实体id */
  const originId = computed(() => container?.id || '');

  /** 实体数据模型 */
  const dataModel = computed<DataModelOptions>(() => unref(container?.props.dataModel) ?? {});

  /** 加载状态  */
  const loading = ref(false);

  // 竞态保护：丢弃过期请求结果
  let requestSeq = 0;

  /** 向统一 store 写入数据 */
  async function fetchData(
    params?: Record<string, any>,
    loadOptions: FetchDataOptions = {}
  ): Promise<void> {
    if (!originId.value) return;
    const seq = ++requestSeq;
    loading.value = true;
    try {
      // 合并初始参数和传入参数
      const finalParams = {
        ...(isFunction(initialParams) ? initialParams?.() : (initialParams ?? {})),
        ...params,
      };
      await dataSourceStore.fetchDataByModel(originId.value, dataModel.value, {
        params: finalParams,
        ...loadOptions,
      });
    } finally {
      if (seq === requestSeq) loading.value = false;
    }
  }

  // 监听 dataModel 变化：首次立即加载，后续变更自动重新加载
  if (autoRefresh) {
    const debouncedLoad = useDebounceFn(fetchData, debounceMs);
    let firstRun = true;

    watch(
      dataModel,
      () => {
        if (firstRun) {
          firstRun = false;
          fetchData();
        } else {
          debouncedLoad();
        }
      },
      { immediate: true, deep: true }
    );
  }

  return {
    loading,
    fetchData,
  };
}

export function useData(
  container: Container | Page,
  options: UseDataOptions = {}
): UseApplyDataReturn & UseFetchDataReturn {
  return {
    ...useFetchData(container, options),
    ...useApplyData(container),
  };
}
