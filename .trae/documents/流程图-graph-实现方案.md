# page-neural 流程图（core/graph）实现方案

## 一、目标与范围

在 [index.vue](file:///d:/workspace/gritty-lots/packages/page-neural/src/core/graph/index.vue) 中基于 `@vue-flow/core` 实现实体引用关系流程图，数据来自主 store 的页面 / 布局 / 容器 / 数据源，图节点与边写入 store 的 `nodes` / `edges`。

已确认的范围（来自澄清）：

1. **入口**：仅实现组件，**不接入任何入口**（不在工具条加按钮，不在 `core/index.vue` 挂载）。
2. **节点范围**：仅 `page` / `layout` / `container` / `data` 四类实体；不为表格列、按钮单独建节点。
3. **引用判定**：「已引用」= 该节点是至少一条边的 `target`（有入边）；无入边的节点为「未引用」（虚线 + 淡化样式）。

不做的事：不新增第三方依赖（不引 dagre/elk）、不改 `mockData.ts`、不改 `initData` 行为、不改其它模块渲染逻辑。

## 二、现状分析

- [graph/index.vue](file:///d:/workspace/gritty-lots/packages/page-neural/src/core/graph/index.vue) 为空文件，`core/graph` 目录下只有 `graph引用关系说明.md`。
- `@vue-flow/core|background|controls|minimap` 已在 [package.json](file:///d:/workspace/gritty-lots/packages/page-neural/package.json#L24-L27) 声明，且 [style.css](file:///d:/workspace/gritty-lots/packages/page-neural/src/style.css#L10-L18) 已 import 四套样式，但项目内**尚无任何 vue-flow 使用代码**。
- [store/index.ts](file:///d:/workspace/gritty-lots/packages/page-neural/src/store/index.ts#L15-L18) 中 `nodes: []` / `edges: []` 无类型；getters 已有 `getContainer` / `getPage` / `getLayout`（L45-L50），缺 `getDataSource` 与实体展示信息聚合方法。
- 实体结构与引用字段（见 `graph引用关系说明.md`）：
  - `Page.layoutId` → Layout；`Page.props.dataModel.sourceId / referenceId`
  - `LayoutSplitterNode.children[].containerId` → Container（可递归嵌套 `children[0]`）
  - `Container.props.dataModel.sourceId / referenceId`
  - tabs 容器 `props.containerModel.tabMaps[].referenceId` → Page
  - `DataSource.id` 可能为空（类型定义 `id?: string`）
- 别名：`@neural/*` → `packages/page-neural/src/*`；图标统一用 `NeuralIcon`（`@lucide/vue` 全量导出，可直接写 lucide 名称）；主题色/暗黑用 Tailwind `dark:` 与 `--p-primary-*`。
- 现有全屏浮层参考样式：[core/layout/index.vue](file:///d:/workspace/gritty-lots/packages/page-neural/src/core/layout/index.vue#L10-L12) 使用 `absolute ... z-40 w-full h-full left-0 top-0`。

## 三、变更清单

### 1. 新增 `src/types/graph.ts`

```ts
/** 图节点关联的实体类型 */
export type GraphEntityType = 'page' | 'layout' | 'container' | 'data';

/** 图节点：仅保存节点自身 id 与关联实体 id */
export interface GraphNode {
  nodeId: string; // 创建节点时生成（node-xxx）
  referId: string; // 关联的 page / layout / container / data 实体 id
}

/** 图边：由节点间引用关系生成，source / target 均为 nodeId */
export interface GraphEdge {
  id: string; // edge-xxx
  source: string;
  target: string;
}

/** 节点展示信息：由 referId 反查得到的统一结构 */
export interface GraphEntity {
  id: string;
  name: string;
  type: GraphEntityType;
  subType: string; // 容器子类型 / 数据源类型 / 布局方向
  description: string; // 页面描述 / 布局面板数量 / 数据源 url 或 json
}
```

并在 [types/index.ts](file:///d:/workspace/gritty-lots/packages/page-neural/src/types/index.ts#L1) 增加 `export * from './graph';`。

### 2. 修改 `src/store/index.ts`

- state（L15-L18）补类型：
  - `nodes: [] as GraphNode[]`
  - `edges: [] as GraphEdge[]`
- getters（在 `getLayout` 之后，即原 L45-L50 区域）新增：
  - `getDataSource: (state) => (id: string) => state.dataSources.find((item) => item.id === id)`
  - `getGraphEntity: (state) => (referId: string): GraphEntity | undefined`，依次在 `pages` / `layouts` / `containers` / `dataSources` 中按 id 命中，返回统一 `GraphEntity`：
    - page：`name`、`subType: 'page'`、`description: page.description`
    - layout：`name || '布局'`、`subType: layout.layout`、`description: \`${children.length} 个面板\``
    - container：`name`、`subType: container.subType`、`description: 子容器数量`
    - data：`name`、`subType: type`（json/http）、`description: url || json`
    - 未命中返回 `undefined`
- actions 新增：
  ```ts
  // 生成流程图：按四类实体的引用关系重建节点与边
  buildGraph() {
    const { nodes, edges } = buildGraphData({
      pages: this.pages,
      layouts: this.layouts,
      containers: this.containers,
      dataSources: this.dataSources,
    });
    this.nodes = nodes;
    this.edges = edges;
  }
  ```

### 3. 新增 `src/core/graph/buildGraph.ts`（纯函数，无 vue / pinia 依赖）

导出 `buildGraphData(input: { pages; layouts; containers; dataSources }): { nodes: GraphNode[]; edges: GraphEdge[] }`：

- 内部 `nodeIdMap: Map<referId, nodeId>` + `ensureNode(referId)`：首次遇到实体时用 `generateId(nodeTypes.node)` 生成 `nodeId`（对应「创建节点时生成」），push `{ nodeId, referId }`。
- 内部 `connect(fromReferId, toReferId)`：两端先 `ensureNode`，按 `fromReferId => toReferId` 去重，push `{ id: generateId(nodeTypes.edge), source, target }`。**引用目标实体不存在时跳过该边**（不建悬空节点）。
- 遍历顺序（决定节点数组顺序）：
  1. `pages`：`ensureNode(page.id)`；`connect(page.id, page.layoutId)`；按 `props.dataModel.mode` 连边——`source` 取 `sourceId`，`reference` 取 `referenceId`（`mode` 缺省时以字段有值为准）。
  2. `layouts`：递归 `walkSplitter(splitter)`，对每个 `panel` 执行 `connect(splitter.id, panel.containerId)`，若 `panel.children[0]` 存在则继续递归。
  3. `containers`：`ensureNode(container.id)`；`props.dataModel` 同上；`subType === 'tabs'` 时遍历 `props.containerModel.tabMaps`，对 `referenceId` 执行 `connect(container.id, tabMap.referenceId)`。
  4. `dataSources`：仅 `ensureNode(dataSource.id)`（可能无入边 → 未引用样式）。
- 只使用 `@neural/types` 类型 + `@neural/core/utils` 的 `generateId` + `@neural/data/const` 的 `nodeTypes`。

### 4. 新增 `src/core/graph/nodes/baseNode.vue`（公共节点基础组件）

所有节点类型的唯一样式来源，后续统一调整只改这里。

- props：`entity: GraphEntity`、`referenced: boolean`、`icon?: string`。
- 结构：
  - 根卡片 `w-56 rounded-lg border bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900`；
  - 已引用：`border-gray-300`；未引用：`border-dashed border-gray-300 opacity-60`；
  - 头行：`NeuralIcon`（图标）+ `PrimeVue Tag`（类型名，未引用时 `severity="secondary"`）+ 名称 `truncate`；
  - 信息行：`id` 单行截断（`text-[10px] font-mono text-gray-400`）、`subType` 小字标签、`description` 单行 `truncate`；
  - 连接点：`<Handle type="target" :position="Position.Left" />`、`<Handle type="source" :position="Position.Right" />`（`Position` 由 `@vue-flow/core` 提供）。
- 类型名通过 `nodeTypeNames` + `containerSubTypeNames` 映射中文（`@neural/data/const`）。

### 5. 新增 `src/core/graph/nodes/pageNode.vue` / `layoutNode.vue` / `containerNode.vue` / `dataNode.vue`

每个都是薄封装：`defineProps<{ data: { referId: string; nodeId: string; referenced: boolean } }>()`，内部 `const entity = computed(() => pageNeuralStore.getGraphEntity(props.data.referId))`，`v-if="entity"` 渲染 `BaseNode` 并各传固定 `icon`：

| 组件                | 图标              | 说明                                     |
| ------------------- | ----------------- | ---------------------------------------- |
| `pageNode.vue`      | `FileText`        | 页面                                     |
| `layoutNode.vue`    | `LayoutDashboard` | 布局（subType 显示 horizontal/vertical） |
| `containerNode.vue` | `Box`             | 容器（subType 显示中文容器类型）         |
| `dataNode.vue`      | `Database`        | 数据源（subType 显示 json/http）         |

### 6. 重写 `src/core/graph/index.vue`

- import：`VueFlow`、`MarkerType`、`Position`（无需在此用）来自 `@vue-flow/core`；`Background` / `Controls` / `MiniMap` 来自对应包。
- 数据：
  - `onMounted(() => pageNeuralStore.buildGraph())`；
  - `referencedIds = computed(() => new Set(pageNeuralStore.edges.map((e) => e.target)))`；
  - `flowNodes = computed<Node[]>`：按 `getGraphEntity(referId).type` 分组，列顺序 `page → layout → container → data`；`position = { x: typeIndex * 300, y: indexInGroup * 120 }`；`type` 为实体类型字符串；`data = { nodeId, referId, referenced }`；
  - `flowEdges = computed<Edge[]>`：映射 store 边，`type: 'smoothstep'`、`markerEnd: { type: MarkerType.ArrowClosed }`；
  - `nodeTypes = { page: PageNode, layout: LayoutNode, container: ContainerNode, data: DataNode }`。
- 模板：根容器 `absolute inset-0 z-40 h-full w-full bg-white dark:bg-gray-950`（复用布局编辑器浮层写法，便于后续任意位置挂载）；内部 `<VueFlow :nodes :edges :node-types fit-view-on-init :min-zoom="0.2" :max-zoom="2">` + `<Background />` + `<Controls />` + `<MiniMap />`。
- `<style scoped>` 仅做 vue-flow 局部主题微调（如节点无内边距），遵守 `css-generate` 规则，不写全局样式。

## 四、假设与决策

| 项           | 决策                                              | 理由                                                                 |
| ------------ | ------------------------------------------------- | -------------------------------------------------------------------- |
| 节点存储字段 | 严格只有 `nodeId` + `referId`                     | 用户要求；展示信息运行时由 `getGraphEntity` 反查                     |
| 实体类型判定 | 按 referId 在各数组中的命中结果判定，不用 id 前缀 | mock 数据 id 为 `p-` / `c-` / `l-` / `d-`，与 `nodeTypes` 前缀不一致 |
| 节点创建次数 | 每个实体只建一个节点（`nodeIdMap` 去重）          | 同一实体可能被多处引用（如容器引用同名数据源）                       |
| 边去重       | 按 source→target 去重                             | 避免同关系重复绘制                                                   |
| 自动布局     | 按实体类型分层（4 列），同列纵向堆叠              | 不引入额外布局库；数据规模小（十级节点）                             |
| 未引用判定   | 无入边                                            | 用户确认                                                             |
| 入口         | 不接入                                            | 用户确认；组件自身按全屏浮层样式实现，后续可直接 `v-if` 挂载         |
| 悬空引用     | 目标实体不存在则不建边、不建节点                  | 避免出现无法展示信息的空节点                                         |

## 五、验证步骤

1. `pnpm --filter @gritty-lots/page-neural build`（含 `vue-tsc -b` 类型检查）通过。
2. `pnpm exec oxlint packages/page-neural/src/core/graph packages/page-neural/src/store/index.ts` 无新增 error。
3. 自查清单：
   - 用 mockData 数据推断节点数应为：页面 1、布局 2、容器 4、数据源 3（共 10）；
   - 边应包含：page→layout、两个 layout→各自叶子容器、table 容器→数据源 `d-ebf0f2e6`、tag 列不产生边、未被引用的数据源 `d-40708f69` / `d-d700ac0a` 显示未引用样式、根页面无入边也显示未引用样式；
   - 亮/暗色下卡片、Tag、MiniMap 可读。
4. 如需可视化验收（可选，不默认执行）：临时在 `core/index.vue` 挂 `<Graph />` 观察后立即还原。
