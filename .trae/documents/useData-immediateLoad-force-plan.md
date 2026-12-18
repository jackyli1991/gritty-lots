# useData immediateLoad 与 loadData force 实现方案

## 概述

为 `useData` 补齐两处能力：

1. 首次自动加载受 `dataModel.immediateLoad` 控制：`true` 立即请求，`false` 不请求；`immediateLoad` 缺省时按 `true` 处理（兼容 mock 数据与历史配置）。
2. `loadData` 支持第二个参数 `{ force?: boolean }`。`force` 用于 reference 模式强制刷新被引用实体的数据（沿引用链找到真正取数的实体并重新请求）；source 模式本身每次调用都会请求，force 不影响其行为。

同时恢复 `autoLoad` 选项，让 `index.vue` 作为唯一自动加载入口，子容器仅消费数据，避免重复请求。

## 现状分析

- [useData.ts](file:///Users/gritty_ly/workspace/gritty-lots/packages/page-neural/src/composables/useData.ts)
  - 当前已移除自动加载逻辑（`watch`、`useDebounceFn`、`autoLoad` 均被注释或删除），`loadData` 只有 `params` 一个参数。
  - `index.vue` 第 29 行注释仍写着「watch(dataModel, immediate) 负责首次 + 后续变更」，但实际未生效。
- [dataSource.ts](file:///Users/gritty_ly/workspace/gritty-lots/packages/page-neural/src/store/dataSource.ts)
  - `fetchDataByModel` 在 reference 模式只调用 `setReference`，不会请求被引用实体，因此引用表格分页时无法刷新数据。
  - source 模式每次调用都会发请求（HTTP）或实时解析（JSON）。
- [dataModel.ts](file:///Users/gritty_ly/workspace/gritty-lots/packages/page-neural/src/core/models/dataModel.ts)
  - 已新增 `immediateLoad?: boolean`，默认 model 为 `true`；但 mock 数据与列级 `dataModel` 中未显式写入该字段。
- [table.vue](file:///Users/gritty_ly/workspace/gritty-lots/packages/page-neural/src/core/container/table.vue#L65-L72)
  - 分页已调用 `loadData({ page, pageSize }, { force: true })`，等待 composable 支持第二个参数。
- [index.vue](file:///Users/gritty_ly/workspace/gritty-lots/packages/page-neural/src/core/container/index.vue#L29-L30)
  - 使用 `useData(props.id)` 作为容器统一入口。
- 其他消费方：
  - [normal.vue](file:///Users/gritty_ly/workspace/gritty-lots/packages/page-neural/src/core/container/normal.vue#L22-L28) 只读数据并手动刷新。
  - [tag.vue](file:///Users/gritty_ly/workspace/gritty-lots/packages/page-neural/src/render/table/cells/tag.vue#L21-L22)、[multiTag.vue](file:///Users/gritty_ly/workspace/gritty-lots/packages/page-neural/src/render/table/cells/multiTag.vue#L22-L23) 依赖自动加载拉取枚举数据。
  - [table-column.ts](file:///Users/gritty_ly/workspace/gritty-lots/packages/page-neural/src/core/forms/table-column.ts#L70-L77) 只在配置回调中读取当前容器数据，不需要自动加载。

## 变更方案

### 1. `packages/page-neural/src/composables/useData.ts`

1. 恢复 `UseDataOptions.autoLoad`（默认 `true`）与 `debounceMs`（默认 300）。
2. 新增 `LoadDataOptions`：
   ```ts
   interface LoadDataOptions {
     /** 是否强制刷新数据；reference 模式会沿引用链重新请求被引用实体的数据 */
     force?: boolean;
   }
   ```
3. `loadData` 签名改为：
   ```ts
   async function loadData(
     params?: Record<string, any>,
     options: LoadDataOptions = {}
   ): Promise<void>;
   ```
   内部调用改为：
   ```ts
   await dataSourceStore.fetchDataByModel(originId.value, dataModel.value, params, {
     force: options.force,
   });
   ```
4. 恢复自动加载监听，仅首次按 `immediateLoad` 决定：
   ```ts
   if (autoLoad) {
     const debouncedLoad = useDebounceFn(loadData, debounceMs);
     let firstRun = true;

     watch(
       dataModel,
       () => {
         if (firstRun) {
           firstRun = false;
           // 缺省视为 true，仅显式 false 时跳过首次加载
           if (dataModel.value.immediateLoad !== false) loadData();
         } else {
           debouncedLoad();
         }
       },
       { immediate: true, deep: true }
     );
   }
   ```
   - 首次挂载：`immediateLoad !== false` 才请求。
   - 后续 `dataModel` 变化：继续自动重新加载（与旧行为一致）。
5. 同步更新 `UseDataReturn.loadData` 类型与注释。

### 2. `packages/page-neural/src/store/dataSource.ts`

1. 新增 `FetchDataOptions`：
   ```ts
   interface FetchDataOptions {
     /** 是否强制刷新引用链数据 */
     force?: boolean;
     /** 内部使用：避免引用环导致递归死循环 */
     visited?: Set<string>;
   }
   ```
2. 新增辅助函数 `resolveEntityDataModel(id)`，按 `页面 → 容器 → 节点` 顺序读取 `props.dataModel`（节点数组按 `{ id?: string; props?: Record<string, any> }` 断言）。
3. `fetchDataByModel` 增加第四个参数 `options: FetchDataOptions = {}`，并加入环检测：
   ```ts
   const { force = false } = options;
   const visited = options.visited ?? new Set<string>();
   if (visited.has(originId)) return;
   visited.add(originId);
   ```
4. reference 分支改为：
   ```ts
   if (mode === 'reference') {
     this.setReference(originId, dataModel.referenceId);
     if (force && dataModel.referenceId) {
       const referencedModel = resolveEntityDataModel(dataModel.referenceId);
       if (referencedModel) {
         await this.fetchDataByModel(dataModel.referenceId, referencedModel, params, {
           force: true,
           visited,
         });
       }
     }
     return;
   }
   ```
   - `force=false`：保持现状，只登记引用关系。
   - `force=true`：沿引用链递归到真正取数的实体，并携带当前 `params`（如分页参数）重新请求。
5. source 分支不变，仍然每次调用都请求，force 不改变其行为。

### 3. `packages/page-neural/src/core/container/table.vue`

- 第 35 行改为仅消费数据：
  ```ts
  const { container, data, loadData, loading, getExtraFieldData } = useData(props.id, {
    autoLoad: false,
  });
  ```
- 第 68–71 行分页调用保持 `loadData({ page, pageSize }, { force: true })`。

### 4. `packages/page-neural/src/core/container/normal.vue`

- 恢复非自动加载：
  ```ts
  const { data, loadData } = useData(props.id, { autoLoad: false });
  ```
- `loadPage` 保持不变。

### 5. `packages/page-neural/src/core/forms/table-column.ts`

- 配置回调中只读取数据，不需要自动加载：
  ```ts
  const { data: containerData } = useData(pageNeuralStore.activeContainerId, {
    autoLoad: false,
  });
  ```

### 6. `packages/page-neural/src/render/table/cells/tag.vue` 与 `multiTag.vue`

- 保持 `useData(column.id, { dataModel: column.dataModel })`，即默认 `autoLoad: true`。
- 其 `dataModel` 未显式配置 `immediateLoad`，按缺省 `true` 自动加载枚举数据。

### 7. `packages/page-neural/src/components/dataSourcePicker/dataSourcePicker.vue`

为让「立即执行」开关与缺省行为一致，做两处小修：

1. `onModeChange` 保留 `immediateLoad`：
   ```ts
   const next: Partial<DataModelOptions> = {
     mode: value,
     immediateLoad: base.immediateLoad,
   };
   ```
2. `ToggleSwitch` 的 `model-value` 缺省展示为开启：
   ```html
   :model-value="modelValue?.immediateLoad !== false"
   ```

## 假设与决策

| 决策点                 | 结论                                                        | 原因                                                                                        |
| ---------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `immediateLoad` 缺省值 | 按 `true` 处理（`!== false` 才加载）                        | mock 数据与列 `dataModel` 未写该字段，若按严格 `true` 判断会导致现有页面/枚举数据全部不加载 |
| 首次 vs 后续加载       | 首次按开关，后续 `dataModel` 变化仍自动加载                 | 已与用户确认，沿用旧 watch 语义                                                             |
| `force` 对 source 模式 | 不改变；source 仍每次请求                                   | 已与用户确认，force 只用于刷新引用链                                                        |
| 重复请求               | 恢复 `autoLoad`，`index.vue` 唯一自动加载，子容器传 `false` | 已与用户确认                                                                                |
| 引用链环               | `visited` 集合防止递归死循环                                | 引用可能形成 A→B→A                                                                          |

## 验证步骤

1. 运行类型检查/构建：
   ```bash
   pnpm --filter @gritty-lots/page-neural build
   ```
2. 手动验证：
   - 容器 `dataModel.immediateLoad` 为 `true`（或缺省）时，页面加载后立即发起请求。
   - 设为 `false` 时，首次不发起请求；点击 normal 容器「刷新」后可正常加载。
   - source 模式表格分页：每次翻页都携带 `page/pageSize` 重新请求。
   - reference 模式表格分页：翻页时沿引用链刷新被引用实体的数据，行数据与 `totalField` 同步更新。
   - 列标签/多标签枚举数据仍能在首次渲染时加载。
