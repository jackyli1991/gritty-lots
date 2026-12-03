# page-neural 渲染层拆分 实施计划

## 一、现状分析

### 目录结构

```
src/
├── core/              # 编辑层（本次不改）
│   ├── index.vue      # NeuralGraph 入口：顶部/底部工具栏、拖拽、mock 初始化、Layout 编辑态
│   ├── layout/
│   │   ├── index.vue         # Layout 编辑态容器：RenderLayout + Layers 面板
│   │   ├── renderLayout.vue  # 编辑态布局：gutter 拖拽、右键菜单、选中高亮
│   │   └── utils.ts          # 被 store/layout.ts 引用（core/forms/container, core/layout/utils）
│   └── container/     # 容器组件（各子类型 + 根入口）
│       ├── index.vue  # 引用 @neural/dnd/DroppableItem（编辑拖拽）
│       ├── table.vue  # 引用 @neural/core/forms/table-column.columnsHasDataModel
│       └── ...
├── render/            # 渲染层（本次目标）
│   ├── index.vue      # 空壳，待填充
│   ├── layout/
│   │   └── index.vue  # 纯布局渲染，但引用了 @neural/core/layout/utils ❌
│   ├── table/         # 表格单元格渲染组件 ✅ 已存在且纯渲染
│   └── utils/         # render 工具函数 ✅ 已存在且纯渲染
├── store/             # shared：pageNeuralStore / layoutStore
├── types/             # shared
├── data/              # shared
├── components/        # shared
├── composables/       # shared
└── index.ts           # 包入口：导出 NeuralGraph（core）
```

### 关键约束

1. **render 层禁止引用 core 层**：即 `src/render/**` 中不出现 `@neural/core/*` 的 import
2. **不改 src/core 任何文件**
3. **render 层是纯渲染**：无编辑、无拖拽、无 mock 初始化、无工具栏、无右键菜单、无 gutter 拖拽
4. **shared 层可引用**：store、types、data、components、composables、render/utils 等不在 core 下的均可

### Alias 映射

```
@neural/*  →  ./src/*
@neural/core/layout/utils  →  src/core/layout/utils.ts  ❌ render 层不能引用
@neural/render/utils       →  src/render/utils/*.ts      ✅
@neural/store              →  src/store/index.ts         ✅ shared
@neural/types              →  src/types/index.ts         ✅ shared
```

### 需处理的 core 层引用点

| 文件                     | 当前引用                                                           | 处理方案                                       |
| ------------------------ | ------------------------------------------------------------------ | ---------------------------------------------- |
| render/layout/index.vue  | `@neural/core/layout/utils` → `getPanelSplitter`, `panelFlexStyle` | 复制到 `render/layout/utils.ts`                |
| core/container/table.vue | `@neural/core/forms/table-column` → `columnsHasDataModel`          | render 层改为直接判断 `col.dataModel` 是否存在 |

---

## 二、文件变更清单

### 新建文件（均在 `src/render/` 下）

| 文件                          | 说明                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------- |
| `render/layout/utils.ts`      | 纯渲染工具函数：`panelFlexStyle`, `panelStyle`, `getPanelSplitter`, `DEFAULT_PANEL_UNIT` |
| `render/container/index.vue`  | 容器根入口：从 store 查 container，去掉 DroppableItem、handleActive、neural-modal        |
| `render/container/normal.vue` | 迁移自 `core/container/normal.vue`，基本不变                                             |
| `render/container/table.vue`  | 迁移自 `core/container/table.vue`，替换 `columnsHasDataModel` 引用                       |
| `render/container/form.vue`   | 迁移自 `core/container/form.vue`，保持不变                                               |
| `render/container/tabs.vue`   | 迁移自 `core/container/tabs.vue`，保持不变                                               |
| `render/container/drawer.vue` | 迁移自 `core/container/drawer.vue`，保持不变                                             |

### 覆盖/重写文件

| 文件                      | 变更                                                                   |
| ------------------------- | ---------------------------------------------------------------------- |
| `render/index.vue`        | 从空壳改为纯渲染入口组件                                               |
| `render/layout/index.vue` | 改 import：`@neural/core/layout/utils` → `@neural/render/layout/utils` |

### 修改文件

| 文件                 | 变更                                                         |
| -------------------- | ------------------------------------------------------------ |
| `index.ts`（包入口） | L8 改为同时导出 core（NeuralGraph）和 render（NeuralRender） |

---

## 三、实施步骤

### Step 1：新建 `render/layout/utils.ts`

从 `core/layout/utils.ts` 复制纯渲染所需的函数：

```ts
// render/layout/utils.ts
import type { LayoutPanelNode, LayoutSplitterNode } from '@neural/types';

/** 面板尺寸单位 */
export type PanelUnit = NonNullable<LayoutPanelNode['useUnit']>;

/** 新增面板的默认尺寸单位 */
export const DEFAULT_PANEL_UNIT: PanelUnit = '%';

/** 计算面板的 inline flex 样式 */
export function panelFlexStyle(panel: LayoutPanelNode): Record<string, string> {
  const unit = panel.useUnit ?? DEFAULT_PANEL_UNIT;
  const size = panel.sizeValue ?? 50;
  if (unit === '%') {
    return { flex: `${size} 1 0px` };
  }
  return { flex: `0 0 ${size}${unit}` };
}

/** 计算面板盒模型样式（flex + 背景色） */
export function panelStyle(panel: LayoutPanelNode): Record<string, string> {
  const style = panelFlexStyle(panel);
  if (panel.backgroundColor) style.backgroundColor = panel.backgroundColor;
  return style;
}

/** 从面板取出唯一的嵌套分隔器 */
export function getPanelSplitter(panel: LayoutPanelNode): LayoutSplitterNode | undefined {
  return panel.children[0];
}
```

### Step 2：更新 `render/layout/index.vue`

改 import，去掉 `@neural/core/layout/utils`，改用 Step 1 新建的 utils：

```diff
- import { getPanelSplitter, panelFlexStyle } from '@neural/core/layout/utils';
+ import { getPanelSplitter, panelFlexStyle } from './utils';
```

其余逻辑不变（已经是纯渲染的递归 flex 布局）。

### Step 3：新建 `render/container/index.vue`

从 `core/container/index.vue` 迁移，去掉编辑相关：

- ❌ 去掉 `DroppableItem` 包裹（dnd 拖拽）
- ❌ 去掉 `handleActive` + `@click.stop`（编辑态选中）
- ❌ 去掉 `inject('neural-modal')`
- ❌ 去掉 `generateContainerStyle/Class` 以外的 `@neural/render/utils` 引用（这个可以保留）
- ✅ 保留：从 store 查 container、按 subType 分发子容器组件、样式生成

关键差异（对比 core 版）：

```vue
<!-- render 版：无 DroppableItem、无 handleActive -->
<div class="page-neural-container relative" :class="containerClassList" :style="containerStyle">
  <component :is="containerComponent" :container="container" />
</div>
```

### Step 4：迁移子容器组件

从 `core/container/` 复制到 `render/container/`，做最小改动：

#### normal.vue

- 基本不变，它本来就是纯渲染

#### table.vue

- 改 import：`columnsHasDataModel` 替换为直接判断 `col.dataModel`
- **原代码**：
  ```ts
  import { columnsHasDataModel } from '@neural/core/forms/table-column';
  // 使用处：
  if (!columnsHasDataModel.has(col.type) || !col.dataModel) return;
  ```
- **改为**：
  ```ts
  // 直接判断 col.dataModel 是否存在，无需 columnsHasDataModel Set
  // 使用处：
  if (!col.dataModel) return;
  ```
- 其余不变

#### form.vue / tabs.vue / drawer.vue

- 直接复制，它们本来就是从 store 查 container、纯展示

### Step 5：重写 `render/index.vue`

从空壳改为纯渲染入口组件，参照 `core/index.vue` 但去掉所有编辑能力：

```vue
<script setup lang="ts">
  import Layout from './layout/index.vue';
  import { usePageNeuralStore } from '@neural/store';

  const pageNeuralStore = usePageNeuralStore();
</script>

<template>
  <div class="page-neural-render w-full h-full flex flex-col relative overflow-hidden">
    <Layout :node="pageNeuralStore.activeLayout!" />
  </div>
</template>
```

对比 core/index.vue 去掉的内容：

- ❌ DragDropProvider、DragMonitorPanel、DragOverlay（dnd）
- ❌ PageToolbar、MaterialToolbar、ContainerToolbar（编辑工具栏）
- ❌ LayersTogger、MiniMaps（编辑面板）
- ❌ useModal / confirmDialog / Toast（编辑弹窗）
- ❌ initPageNeural / mockData 初始化
- ❌ copyMockData

### Step 6：更新包入口 `index.ts`

在 L8 附近增加 render 组件的导入和导出：

```diff
  import { NeuralGraph } from './core/index';
+ import NeuralRender from './render/index.vue';

  export default {
    install(app: any, options: any) {
      app.component('GrittyNeuralGraph', NeuralGraph);    // 编辑层
+     app.component('GrittyNeuralRender', NeuralRender);  // 渲染层
      // ... 其余不变
    },
  };

+ // 独立导出，宿主可按需单独引入渲染层
+ export { NeuralRender };
```

### Step 7：构建验证

执行类型检查 + 构建，确保无 core 引用残留、无 TS 错误。

---

## 四、依赖与注意事项

### shared 层引用合法性

render 层可引用：

- `@neural/store`（pageNeuralStore，container 需要查数据）
- `@neural/types`（类型定义）
- `@neural/data/table`、`@neural/data/options`（表格元数据）
- `@neural/render/utils`、`@neural/render/table/*`（纯渲染工具）
- `@neural/components`（共享组件）
- `@neural/composables/useData`（数据获取 composable）

render 层**不可**引用：

- `@neural/core/*`（任何 core 下的内容）
- `@neural/dnd/*`（编辑态拖拽）

### store/layout.ts 不在 render 层引用

layoutStore 的所有状态（hoveredPanelId、selectedNode、layersVisible 等）都是编辑态用的。render/layout 不需要引用它，只用 pageNeuralStore.activeLayout 获取布局树数据。

### 宿主需先调 initData

render 层组件本身不做 mock 数据初始化，宿主应用需在渲染前调用 `pageNeuralStore.initData({ containers, layouts, pages })` 填充 store。

---

## 五、验证

1. **TS 编译通过**：`tsc --noEmit` 无类型错误
2. **render 层 grep 检查**：`grep -r "@neural/core/" src/render/` 应为空
3. **运行时检查**：用 admin 宿主打开应用，GrittyNeuralRender 组件可正常渲染布局 + 容器

---

## 六、风险与处理

| 风险                                                                                | 处理                                                                                                          |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 子容器组件（table/normal）依赖 `@neural/composables/useData` 和 PrimeVue            | 这些不在 core 下，render 层可正常引用                                                                         |
| store/index.ts 引用了 `@neural/core/forms/container` 和 `@neural/core/layout/utils` | store 是 shared 层，不在 render 目录内，不受约束                                                              |
| columnsHasDataModel Set 移除后 dataModel 预取逻辑是否正常                           | 改为直接判断 `col.dataModel` 是否 truthy，等价语义（有 dataModel 就预取）                                     |
| 宿主只安装渲染层时 PrimeVue 是否已注册                                              | 包入口 install 中已注册 PrimeVue（含 NeuralGraph），渲染层复用该能力；若宿主单独使用渲染层需自行安装 PrimeVue |
