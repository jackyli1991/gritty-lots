# 表格列单元格取数（按列惰性共享）实施计划

## 一、需求摘要

实现 `packages/page-neural/src/render/container/table.vue` 中 `getColumnOptionsTask` + `provide('table-column-options', ...)` 的列取数能力（当前是未完成的草稿，`ColumnOptionsTask` 类型与 `task` 变量都不存在，直接构建会报错）：

1. 同一列只取数一次，同列 N 个单元格共享同一个任务与同一份缓存；
2. 按列 `dataModel` 取数，引用源数据更新后能拿到最新数据；
3. 复用 `@neural/shared/query` 现有 TanStack Query 缓存（`queryClient.query` + `dataKey` + `fetchRaw`）；
4. 列处于引用模式时，读取不做严格 key 匹配，只按 `dataKey` 前 4 段做宽松匹配；
5. 只改 `table.vue`，允许新增文件，不动其他现有文件。

## 二、现状分析

### 2.1 当前 table.vue（`src/render/container/table.vue`）

- L77-105：**已有的列数据预取** `columnDataMap`，`watch(columns, { immediate: true, deep: true })` 里对每个带 `dataModel` 的列执行
  `queryClient.query({ queryKey: dataKey(col.id, model), queryFn: fetchRaw(model) })`，再 `pickByResponseField` 落到 `columnDataMap[col.id]`。
- L108-113：`renderColumns` 把 `columnDataMap` 结果以 `col.options` 形式注入列对象（快照，非响应式）。
- L115-136：本次要实现的草稿：`getColumnOptionsTask` 直接 `return task`（`task` 未定义、`ColumnOptionsTask` 未定义）。
- L139：`provide('page-table-columns', renderColumns)` 供多字段列反查列配置。

### 2.2 消费方（不可修改，必须兼容）

- `src/render/table/cells/tag/index.vue:24-31`：`inject<(columnGetter) => ComputedRef<Record<string, any> | null>>('table-column-options', ...)`，`const options = getColumnOptions(() => props.column)`，`text` 同步 `computed` 读 `options.value` 走 `getEnumLabel`。
- `src/render/table/cells/multiTag/index.vue:25`、`status/index.vue:23`：仍读 `props.column.options ?? null`（即 L77-105 的预取结果）。
  → **结论：L77-113 的预取必须保留**，否则 multiTag / status 立即失效；本次只补 L115-136 的惰性列任务。两条路径共用同一套 queryKey，`queryClient` 会去重，不会重复发请求。

### 2.3 查询层能力（`src/shared/query`，只读复用）

- `queryKeys.ts:54-73` `dataKey(entityId, model, params)` → `['neural-data', entityId, mode, mode === 'source' ? sourceId : referenceId, configHash, paramsHash, 'raw']`；`configHash` 含数据源指纹；`responseField` 不在 key 内。
- `dataFetcher.ts:51-81` `fetchRaw(model, params, signal, visited, force)`：`custom` 解析 JSON、`reference` 走引用链（落点写入被引用实体自身的 key）、`source` 发请求。
- `dataFetcher.ts:92-114` `resolveReferenceRawById`：引用链命中缓存直接复用。
- `dataFetcher.ts:31-39` `resolveEntityDataModel(id)`：按 id 取页面/容器的 `dataModel`（推导引用目标的 mode / sourceId / referenceId 用）。
- `dataFetcher.ts:17-24` `resolveDataModelMode(model)`。
- `queryClient.ts:9-22`：`staleTime / gcTime` 30s，`retry 1`。
- 已确认 `@tanstack/vue-query@5.108.8` 的 `QueryClient` 有 `query(options)`（`ensureQueryData` 语义）与 `getQueryCache()`；`QueryCache` 有 `findAll(filters)`（`queryKey` 默认前缀匹配）与 `subscribe(listener)`。
- `@vueuse/core@14.4.0` 的 `computedAsync(cb, initialState, { lazy: true })` 返回 `ComputedRef<T>`：只有读取 `.value` 才置 `started` 并发起执行，未读取的列不发请求；重算有竞态保护。
- `pickByResponseField`（`shared/utils/index.ts:20`）、`stableHash`（`queryKeys.ts:22`）可直接复用。

## 三、方案设计

全部改动集中在 `table.vue` 的 `<script setup>`，替换 L115-136 的草稿，并新增少量状态与辅助函数。不新增文件，不改模板结构。

### 3.1 新增 import

```ts
import { resolveDataModelMode, resolveEntityDataModel } from '@neural/shared/query'; // 合入现有 '@/shared/query' 那条 import
import type { DataModelOptions } from '@neural/types'; // 合入现有 Container type import
import type { QueryKey } from '@tanstack/vue-query';
import { computedAsync } from '@vueuse/core';
import {
  computed,
  effectScope,
  onScopeDispose,
  provide,
  ref,
  shallowRef,
  watch,
  useTemplateRef,
  type ComputedRef,
  type EffectScope,
  type ShallowRef,
} from 'vue';
```

### 3.2 类型与状态（放在 L113 `renderColumns` 之后）

```ts
/** 列取数任务：同列所有单元格共享的异步计算值，未被读取时不发请求 */
type ColumnOptionsTask = ComputedRef<Record<string, any> | null>;

/** 单列任务及配套状态 */
interface ColumnOptionsEntry {
  /** 惰性取数任务 */
  task: ColumnOptionsTask;
  /** 列 dataModel 引用；配置被整体替换时更新以驱动任务重算 */
  model: ShallowRef<DataModelOptions | undefined>;
  /** 任务独立作用域，列被移除时停止其内部监听 */
  scope: EffectScope;
}

/** 列 id → 任务，保证同列只建一个任务、只取一次数（普通 Map，渲染期不写响应式状态） */
const columnOptionsTasks = new Map<string, ColumnOptionsEntry>();

/** 无数据源列共用空 options，避免为未配置数据的列创建任务 */
const emptyColumnOptions: ColumnOptionsTask = computed(() => null);

/** 引用源数据落地令牌：命中引用列前缀的缓存更新时自增，驱动任务重算读取最新缓存 */
const columnOptionsVersion = ref(0);
```

### 3.3 引用列的宽松匹配（需求 4）

```ts
/**
 * 引用列的宽松匹配前缀：dataKey 前 4 段 ['neural-data', referenceId, refMode, fourth]。
 * refMode / fourth 由被引用实体自身的 dataModel 推导；引用目标配置缺失时退化为 2 段前缀。
 */
function resolveReferencePrefix(model?: DataModelOptions): QueryKey | null {
  if (!model || resolveDataModelMode(model) !== 'reference' || !model.referenceId) return null;
  const referenceId = model.referenceId;
  const refModel = resolveEntityDataModel(referenceId);
  const refMode = resolveDataModelMode(refModel);
  if (!refMode) return ['neural-data', referenceId];
  const prefix: QueryKey = ['neural-data', referenceId, refMode];
  const targetId = refMode === 'source' ? refModel?.sourceId : refModel?.referenceId;
  if (targetId) prefix.push(targetId);
  return prefix;
}

/** 按前缀宽松匹配缓存，取最近更新且已有数据的一条（不区分 params / configHash） */
function findCachedColumnOptions(
  prefix: QueryKey,
  responseField?: string
): Record<string, any> | null {
  const [latest] = queryClient
    .getQueryCache()
    .findAll({ queryKey: prefix })
    .filter((query) => query.state.data !== undefined)
    .toSorted((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);
  if (!latest) return null;
  return (pickByResponseField(latest.state.data, responseField) ?? null) as Record<
    string,
    any
  > | null;
}

/** 该 queryKey 是否命中任一引用列的宽松前缀 */
function isReferenceColumnKey(key: QueryKey): boolean {
  if (key[0] !== 'neural-data') return false;
  return columns.value.some((col) => {
    const prefix = resolveReferencePrefix(col.dataModel);
    return !!prefix && prefix.every((segment, index) => key[index] === segment);
  });
}
```

### 3.4 取数主体（需求 2、3）

```ts
/**
 * 按列 dataModel 取数：
 * - 引用列先按前 4 段宽松命中缓存，命中即复用（含被引用实体分页实例的最新数据），不再发请求；
 * - 未命中按规范 dataKey 走 queryClient.query，由 TanStack 负责去重 / 缓存 / 引用链解析。
 */
async function loadColumnOptions(
  colId: string,
  model?: DataModelOptions
): Promise<Record<string, any> | null> {
  if (!model) return null;
  // 读取令牌建立依赖：引用源数据落地时本任务重算（订阅见 3.5）
  void columnOptionsVersion.value;

  const prefix = resolveReferencePrefix(model);
  if (prefix) {
    const cached = findCachedColumnOptions(prefix, model.responseField);
    if (cached !== null) return cached;
  }

  try {
    const raw = await queryClient.query({
      queryKey: dataKey(colId, model),
      queryFn: ({ signal }) => fetchRaw(model, {}, signal),
    });
    return (pickByResponseField(raw, model.responseField) ?? null) as Record<string, any> | null;
  } catch {
    return null;
  }
}
```

### 3.5 订阅自愈（需求 2 的"更新即最新"）

```ts
/** 订阅缓存：引用源数据落定后推进令牌，让引用列任务重算并读到最新数据 */
const stopColumnOptionsSubscribe = queryClient.getQueryCache().subscribe((event) => {
  if (event.type !== 'updated' || event.query.state.status !== 'success') return;
  if (!isReferenceColumnKey(event.query.queryKey)) return;
  columnOptionsVersion.value += 1;
});

/** 列删除 / 取消数据源时清理任务 */
watch(
  columns,
  (list) => {
    const activeIds = new Set(list.filter((col) => col.dataModel).map((col) => col.id));
    columnOptionsTasks.forEach((entry, colId) => {
      if (activeIds.has(colId)) return;
      entry.scope.stop();
      columnOptionsTasks.delete(colId);
    });
  },
  { deep: true }
);

onScopeDispose(() => {
  stopColumnOptionsSubscribe();
  columnOptionsTasks.forEach((entry) => entry.scope.stop());
  columnOptionsTasks.clear();
});
```

不自激循环说明：缓存命中路径直接 return、不再写缓存，令牌推进只会多算一次；`dataKey(colId, model)` 的 entityId 是列 id，不会命中引用源前缀。

### 3.6 任务创建与 provide（需求 1）

```ts
/**
 * 惰性创建并缓存某列的取数任务。
 * - 每列只有一个 ComputedRef，同列 N 个单元格读同一个 .value，只取一次数
 * - computedAsync + lazy：只有单元格渲染并读取 .value 才执行，未渲染 / 隐藏列不请求
 * - 列 dataModel 被整体替换时更新 model 引用触发重算；原地修改字段由取数回调内的深层读取自动追踪
 */
function getColumnOptionsTask(column: TableColumnRender): ColumnOptionsTask {
  if (!column.dataModel) return emptyColumnOptions;

  const colId = column.id;
  const cached = columnOptionsTasks.get(colId);
  if (cached) {
    if (cached.model.value !== column.dataModel) cached.model.value = column.dataModel;
    return cached.task;
  }

  const model = shallowRef<DataModelOptions | undefined>(column.dataModel);
  const scope = effectScope();
  const task = scope.run(() =>
    computedAsync(() => loadColumnOptions(colId, model.value), null as Record<string, any> | null, {
      lazy: true,
    })
  )!;
  columnOptionsTasks.set(colId, { task, model, scope });
  return task;
}

/**
 * 注入给单元格：传入列 getter，返回该列共享的 options（ComputedRef）。
 * 用 getter 而非快照，列配置变更时 computed 重新求值并同步 model 引用。
 * 单元格写法：const options = getColumnOptions(() => props.column) —— 读 .value 即响应式数据。
 */
provide('table-column-options', (columnGetter: () => TableColumnRender): ColumnOptionsTask =>
  computed<Record<string, any> | null>(() => getColumnOptionsTask(columnGetter()).value ?? null)
);
```

## 四、假设与决策

| 项                             | 决策                                                           | 理由                                                                                                                            |
| ------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 是否保留 L77-113 预取          | 保留                                                           | `multiTag` / `status` 单元格读 `props.column.options`，改它们违反"只改 table.vue"；两条路径同 key，`queryClient` 去重不重复请求 |
| 引用列缓存未命中时是否主动请求 | 请求（`dataKey(colId, model)` + `fetchRaw`）                   | 否则被引用实体未渲染时枚举标签永远空白；`fetchRaw` 的引用链会把落点写入被引用实体自身 key，后续宽松匹配命中                     |
| 宽松匹配命中多条               | 取 `dataUpdatedAt` 最新且 `data !== undefined` 的一条          | 被引用实体可能有分页等多个实例，取最新即最新数据                                                                                |
| 前缀段数                       | 能解析到 mode 用 3~4 段，解析不到用 2 段                       | 需求要求"前 4 项"，解析不到时退化为更宽匹配，避免完全失配                                                                       |
| 分页时强制重取列数据           | 不做                                                           | 本次 5 条需求未包含；且与"同一列只取数一次、读同一缓存"冲突                                                                     |
| 任务缓存容器                   | 普通 `Map`（非 reactive）                                      | 避免在 computed / 渲染期写响应式状态引发额外重算                                                                                |
| 任务生命周期                   | 每列独立 `effectScope` + 列删除时 `stop()` + 组件卸载统一 stop | `computedAsync` 内部 `watchEffect` 在渲染期创建，必须显式归属作用域，否则泄漏                                                   |
| 是否新增文件                   | 不新增                                                         | 逻辑约 120 行，内聚在容器内，改动面最小                                                                                         |

## 五、改动文件

- `packages/page-neural/src/render/container/table.vue`
  - `<script setup>` import 调整（3.1）
  - L115-136 草稿替换为 3.2~3.6 的实现
  - 模板、`columnDataMap` 预取、`provide('page-table-columns', renderColumns)` 均不改

## 六、验证

1. 类型/构建：`pnpm --filter @gritty-lots/page-neural build`（`vue-tsc -b && vite build`）通过。
2. 若构建改动了自动生成的 `packages/page-neural/components.d.ts`（历史已知副产物），用 `git checkout -- packages/page-neural/components.d.ts` 还原。
3. `git status` 确认只有 `table.vue` 在本次变更范围内。
4. 手工验证（`pnpm dev` 打开 admin 的 neural 页面，mock 数据见 `apps/admin/src/views/packages/neural/mockData.ts`）：
   - tag 列绑定数据源：标签按枚举 label 显示，不显示原始值；
   - Query Devtools 中同一列的 `['neural-data', <colId>, ...]` 只有一条查询，翻页/重渲染不新增查询；
   - 隐藏列（`hide: true`）不产生查询（惰性）；
   - 引用模式列：被引用实体数据晚于表格返回时，标签能自愈为正确 label；
   - 修改列 `dataModel`（换数据源 / 换成引用）后标签随之刷新。
