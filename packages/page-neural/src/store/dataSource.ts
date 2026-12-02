import type { DataModelOptions } from '@neural/core/models/dataModel';
import { fetchDataSource } from '@neural/render/utils/fetch';
import { pickByResponseField, resolveDataModelMode } from '@neural/render/utils/shared';
import { usePageNeuralStore } from '@neural/store';
import { defineStore } from 'pinia';

// 从 shared.ts 重新导出，统一由本模块对外提供数据模型相关工具与类型
export { pickByResponseField, resolveDataModelMode };

/** 三种缓存模式 */
type CacheMode = 'reference' | 'source' | 'custom';

/** 取数可选配置 */
interface FetchDataOptions {
  /** 请求参数 */
  params?: Record<string, string>;
  /** 是否强制刷新数据；reference 模式会沿引用链重新请求被引用实体的数据 */
  force?: boolean;
  /** 内部使用：避免引用环导致递归死循环 */
  visited?: Set<string>;
}

/** 缓存条目，以 originId 为键存储，按 mode 携带不同的附加信息 */
interface DataSourceResponseEntry {
  mode: CacheMode;
  /** reference 模式：被引用实体 id */
  referenceId?: string;
  /** source 模式：数据源 id */
  sourceId?: string;
  /** custom 模式：解析后的 JSON；source 模式 + http 为原始响应；reference / source+json 均为 null */
  data: unknown;
}

/** 解析 JSON，空值或非法 JSON 返回 null */
export function parseJson(json?: string): unknown {
  if (!json?.trim()) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/**
 * 按实体 id 读取数据模型配置：页面 / 容器 / 节点均可能挂载 props.dataModel
 * @param id 页面 / 容器 / 节点 id
 */
function findEntityDataModel(id: string): DataModelOptions | undefined {
  if (!id) return undefined;
  const store = usePageNeuralStore();

  const page = store.pages.find((item) => item.id === id);
  if (page) return page.props?.dataModel as DataModelOptions | undefined;

  const container = store.getContainer(id);
  if (container) return container.props?.dataModel as DataModelOptions | undefined;

  const node = (store.nodes as Array<{ id?: string; props?: Record<string, any> }>).find(
    (item) => item.id === id
  );
  return node?.props?.dataModel as DataModelOptions | undefined;
}

/** 正在进行的请求，key 为请求指纹，避免同一份数据并发重复请求 */
const pendingRequests = new Map<string, Promise<void>>();

/** 简单字符串哈希，避免把大段 JSON 直接作为缓存 key */
function hashString(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return String(hash);
}

/**
 * 生成取数指纹：originId + 模式 + 引用/数据源配置 + 合并后的请求参数
 * 用于缓存命中判断与并发请求去重
 */
function buildFetchKey(
  originId: string,
  dataModel: DataModelOptions,
  params: Record<string, string>
): string {
  const mode = resolveDataModelMode(dataModel) ?? 'none';
  const source =
    mode === 'source'
      ? usePageNeuralStore().dataSources.find((item) => item.id === dataModel.sourceId)
      : undefined;
  const mergedParams = { ...dataModel.params, ...params };
  const paramKey = Object.entries(mergedParams)
    .map(([key, value]) => `${key}=${String(value)}`)
    .join('&');

  return JSON.stringify([
    originId,
    mode,
    dataModel.referenceId ?? '',
    dataModel.sourceId ?? '',
    dataModel.customJson ? hashString(dataModel.customJson) : '',
    source?.type ?? '',
    source?.url ?? '',
    source?.json ? hashString(source.json) : '',
    paramKey,
  ]);
}

/** 读取条目的原始数据：source 模式实时从数据源配置解析或返回缓存的原始响应；custom 直接返回缓存数据 */
function getEntryRawData(entry: DataSourceResponseEntry): unknown {
  if (entry.mode !== 'source') return entry.data;
  const source = usePageNeuralStore().dataSources.find((item) => item.id === entry.sourceId);
  return source?.type === 'json' ? parseJson(source.json) : entry.data;
}

/**
 * 取引用链落点实体的原始数据：只沿 reference 链路向下，
 * 不应用引用源（含中间跳）的 responseField
 */
function resolveReferenceData(
  state: Record<string, DataSourceResponseEntry>,
  originId: string,
  visited: Set<string>
): unknown {
  if (!originId || visited.has(originId)) return null;
  visited.add(originId);

  const entry = state[originId];
  if (!entry) return null;

  if (entry.mode === 'reference') {
    return resolveReferenceData(state, entry.referenceId!, visited);
  }
  return getEntryRawData(entry);
}

/**
 * 解析指定实体的数据
 * - reference：只取引用源的原始数据，不应用引用源的 responseField，仅应用当前实体自己的 responseField
 * - source：应用当前实体的 responseField（JSON 实时解析 / HTTP 使用原始响应）
 * - custom：解析后的 JSON 直接返回（自定义模式不应用 responseField）
 * dataModel 由调用方（getDataByModel）直接传入，不再反查 store
 */
function resolveCachedData(
  state: Record<string, DataSourceResponseEntry>,
  originId: string,
  dataModel: DataModelOptions,
  visited: Set<string>
): any {
  if (!originId || visited.has(originId)) return null;
  visited.add(originId);

  const entry = state[originId];
  if (!entry) return null;

  if (entry.mode === 'reference') {
    const rawReferenced = resolveReferenceData(state, entry.referenceId!, visited);
    return pickByResponseField(rawReferenced, dataModel.responseField);
  }

  if (entry.mode === 'source') {
    return pickByResponseField(getEntryRawData(entry), dataModel.responseField);
  }

  // custom：解析后的 JSON 直接返回
  return entry.data;
}

/**
 * 数据源响应缓存与取数入口
 * - 查询：fetchDataByModel 按 dataModel 拉取数据并写入缓存
 * - 获取：getDataByModel 读取缓存，递归解析引用链后按 dataModel 直接返回最终行数据
 */
export const useDataSourceStore = defineStore('page-neural-data-source', {
  state: () => ({
    /** 以 originId 为键，值为带 mode 的条目 */
    responses: {} as Record<string, DataSourceResponseEntry>,
    /** 以 originId 为键，记录最近一次成功取数的指纹，用于跳过重复请求 */
    requestKeys: {} as Record<string, string>,
  }),
  getters: {
    /**
     * 按 originId 读取缓存，递归解析引用链后再按 dataModel 解析为最终行数据
     * @param originId 发起请求的容器 / 组件 / 页面 id
     * @param dataModel 容器上的数据模型配置
     * @returns 可直接用于 DataTable 的行数组；无缓存或数据源不匹配时返回 null
     */
    applyDataByModel:
      (state) =>
      (originId: string, dataModel: DataModelOptions = {}): any => {
        const entry = state.responses[originId];
        if (!entry) return null;

        // 数据源一致性校验：source 模式下请求的 sourceId 必须匹配
        if (
          entry.mode === 'source' &&
          dataModel.sourceId &&
          entry.sourceId !== dataModel.sourceId
        ) {
          return null;
        }
        // resolveCachedData 已按每一跳的 responseField 解析
        const data = resolveCachedData(state.responses, originId, dataModel, new Set());
        // console.log('applyData --------->', originId, dataModel, data);
        return data;
      },

    /**
     * 读取原始数据：沿引用链向下，不应用任何实体的 responseField
     * @param originId 容器 / 组件 / 页面 id
     */
    getRawData:
      (state) =>
      (originId: string): unknown =>
        resolveReferenceData(state.responses, originId, new Set()),
  },
  actions: {
    /** 自定义模式 */
    setCustom(originId: string, data: unknown) {
      this.responses[originId] = { mode: 'custom', data };
    },

    /** 引用模式：只存 referenceId，不存实际数据 */
    setReference(originId: string, referenceId: string | undefined) {
      this.responses[originId] = { mode: 'reference', referenceId, data: null };
    },

    /** 数据源模式：sourceId + data（JSON 数据源传 null） */
    setSource(originId: string, sourceId: string | undefined, data: unknown) {
      this.responses[originId] = { mode: 'source', sourceId, data };
    },

    /**
     * 基于容器 dataModel 查询数据，并将结果写入缓存
     * - custom：解析 JSON 后写入 data
     * - reference：仅存 referenceId（读取时递归解析并应用每一跳 responseField）；force 时沿引用链重新取数
     * - source+http：发起请求后存入原始响应；source+json：不发起请求，data 置空（读取时实时解析）
     * @param originId 发起请求的容器 / 组件 / 页面 id
     * @param dataModel 容器上的数据模型配置
     * @param params 额外请求参数，同名字段覆盖 dataModel.params
     * @param options 取数配置，force 用于强制刷新引用链数据
     */
    async fetchDataByModel(
      originId: string,
      dataModel: DataModelOptions,
      options: FetchDataOptions = {}
    ): Promise<void> {
      const { force = false, params = {} } = options;
      // 引用链防环：同一次刷新中重复访问同一实体时直接跳过
      const visited = options.visited ?? new Set<string>();
      if (visited.has(originId)) return;
      visited.add(originId);
      // console.log('fetchData --------->', originId, dataModel);

      const requestKey = buildFetchKey(originId, dataModel, params);
      // 非强制刷新时，命中同一份数据直接复用缓存
      if (!force && this.requestKeys[originId] === requestKey) return;

      // 同一份数据正在请求中，复用同一个 Promise，避免并发重复请求
      const pending = pendingRequests.get(requestKey);
      if (pending) {
        await pending;
        return;
      }

      const task = (async () => {
        const mode = resolveDataModelMode(dataModel);

        if (!mode) {
          this.setCustom(originId, null);
          return;
        }

        // 自定义：解析 JSON 并缓存
        if (mode === 'custom') {
          this.setCustom(originId, parseJson(dataModel.customJson));
          return;
        }

        // 引用：登记引用关系；force 时沿引用链重新请求真正取数的实体
        if (mode === 'reference') {
          this.setReference(originId, dataModel.referenceId);
          if (force && dataModel.referenceId) {
            const referencedModel = findEntityDataModel(dataModel.referenceId);
            if (referencedModel) {
              await this.fetchDataByModel(dataModel.referenceId, referencedModel, {
                params,
                force: true,
                visited,
              });
            }
          }
          return;
        }

        // source 模式
        const source = usePageNeuralStore().dataSources.find(
          (item) => item.id === dataModel.sourceId
        );
        if (!source) {
          this.setSource(originId, dataModel.sourceId, null);
          return;
        }

        if (source.type === 'http') {
          try {
            const raw = await fetchDataSource(source, { ...dataModel.params, ...params });
            this.setSource(originId, dataModel.sourceId, raw);
          } catch {
            this.setSource(originId, dataModel.sourceId, null);
          }
        } else {
          // JSON 数据源不发请求，data 置空；读取时由 applyDataByModel 实时解析
          this.setSource(originId, dataModel.sourceId, null);
        }
      })();

      pendingRequests.set(requestKey, task);
      try {
        await task;
        this.requestKeys[originId] = requestKey;
      } finally {
        pendingRequests.delete(requestKey);
      }
    },
  },
});
