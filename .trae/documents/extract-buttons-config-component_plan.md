# 抽取通用按钮配置组件 buttons.vue 实施计划

## 一、目标概述

将 [table-action.vue](file:///d:/workspace/gritty-lots/packages/page-neural/src/core/attrs/container/table-action.vue) 中与「更多」无关的通用按钮配置能力（添加、复制、删除、搜索、拖拽排序、选中按钮属性配置）抽取为独立的 `buttons.vue` 组件，供配置列表页面顶部操作按钮等场景复用；`table-action.vue` 改为对 `buttons.vue` 的二次封装，仅保留 `showActionCount` 驱动的「更多」按钮注入 / 移除逻辑。

## 二、现状分析

- [table-action.vue](file:///d:/workspace/gritty-lots/packages/page-neural/src/core/attrs/container/table-action.vue) 当前同时承担两类职责：
  1. 通用按钮列表编辑：顶部工具条（搜索 / 复制 / 删除 / 添加）、横向可拖拽 Tab 列表、选中按钮的属性表单（`buttonConfig`）。
  2. 「更多」特殊逻辑：读取 `attrs.formValues.actionColumnConfig.showActionCount`，在超过展示数量时向 `model` 注入固定 id 为 `MORE_ACTION_BTN_ID` 的「更多」按钮，并在其后展示溢出标识线与提示文案。
- 该组件通过 [forms/table.ts](file:///d:/workspace/gritty-lots/packages/page-neural/src/core/forms/table.ts#L136-L142) 以 `renderComponent` 方式挂载在 `actionBtns` 字段上；`formValues` 由 [Form.vue](file:///d:/workspace/gritty-lots/packages/page-neural/src/components/form/Form.vue#L426-L433) 统一注入到组件 attrs。
- 按钮数据模型为 [ActionButton](file:///d:/workspace/gritty-lots/packages/page-neural/src/types/table.ts#L74-L90)，由 [createButton](file:///d:/workspace/gritty-lots/packages/page-neural/src/core/forms/button.ts#L109-L119) 创建；选中态标注使用 `v-roughUnderline`，拖拽使用 [useSortableList](file:///d:/workspace/gritty-lots/packages/page-neural/src/composables/useSortableList.ts)。
- 当前工程中尚无「列表页面顶部操作按钮」相关配置代码，本次只产出可复用的 `buttons.vue` 并完成 `table-action.vue` 的复用改造，不额外接线新的表单。

## 三、改动方案

### 1. 新增 `packages/page-neural/src/core/attrs/container/buttons.vue`

**职责**：纯通用按钮列表配置器，不感知 `formValues`、`showActionCount`、「更多」等表格操作列概念。

**组件声明**

- `defineOptions({ name: 'ButtonsAttrs' })`
- `const model = defineModel<ActionButton[]>({ default: () => [] })`
- Props（均为可选，默认不启用特殊行为）：

| Prop              | 类型       | 说明                                                                                                                                                |
| ----------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lockedIds`       | `string[]` | 锁定项 id 集合：不可复制、不可删除、不可拖拽；搜索过滤时始终展示（用于「更多」这类系统注入项）                                                      |
| `overflowAfterId` | `string`   | 过滤后列表中该 id 之后的按钮展示「收进下拉」的溢出演算标识线（即现有 `isOverflowIndex` / `isFirstOverflowIndex` 的 `before:` 样式）；不存在时不展示 |

- Slot：`item-hint`，作用域参数 `{ action, index }`，在每个按钮项上方渲染额外内容（`table-action.vue` 用它渲染「更多」的固定指引文案）。

**从 table-action.vue 平移的通用能力（逻辑保持不变）**

- 顶部工具条：`InputText` 关键字搜索（空格分隔多关键字、大小写不敏感、匹配 `content`）、复制按钮、删除按钮（`useNeuralConfirm` 确认）、添加按钮。
- 选中态：`activeId` + `v-roughUnderline`；`activeAction` 按 id 查找。
- 列表渲染：`ScrollArea` 横向滚动；空态区分「未找到匹配的按钮」与「暂无按钮，点击右上角添加」。
- 选中按钮配置表单：复用 `buttonConfig.formConfig.schema / rules / columns`，`onActionChange` 按 id 合并并保持 id 不变。
- 选中项失效时回退到第一项的 watch（immediate）。

**新增/调整的实现细节**

1. 过滤逻辑：
   ```ts
   const lockedSet = computed(() => new Set(props.lockedIds ?? []));
   const filteredActions = computed(() => {
     const keywords = keyword.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
     return model.value.filter(
       (action) => lockedSet.value.has(action.id) || keywords.every((k) => matchKeyword(action, k))
     );
   });
   ```
   即锁定项不受搜索影响，其他行为与现状一致。
2. 溢出标识：
   ```ts
   const overflowIndex = computed(() =>
     props.overflowAfterId
       ? filteredActions.value.findIndex((a) => a.id === props.overflowAfterId)
       : -1
   );
   ```
   `isOverflowIndex(index)` / `isFirstOverflowIndex(index)` 的判定与现有实现一致（按过滤后索引比较）。
3. 列表项差异（对照现有模板）：
   - 非锁定项：保留 `data-sortable-item` 与 `cursor-grab`，可拖拽。
   - 锁定项：不输出 `data-sortable-item`，无 `cursor-grab`，仅可选中编辑。
   - 两项均在 `<Button>` 上方渲染 `<slot name="item-hint" :action="action" :index="index" />`，并由 `table-action.vue` 决定是否显示「更多」提示。
4. 拖拽排序（支持列表中间存在锁定项）：
   ```ts
   onMove(from, to) {
     const movable = model.value.filter((a) => !lockedSet.value.has(a.id));
     const [moved] = movable.splice(from, 1);
     movable.splice(to, 0, moved);
     let i = 0;
     model.value = model.value.map((a) => (lockedSet.value.has(a.id) ? a : movable[i++]));
   }
   ```
   由于锁定项不参与拖拽（无 `data-sortable-item`），`from/to` 是可拖拽项索引；重建时锁定项保持原位置。搜索过滤时沿用现有 `disabled: isFiltering`，避免可见索引错位。
5. 复制 / 删除：
   - `activeIndex` 改为当前选中项在 `model.value` 中的索引。
   - 无选中项或选中锁定项时按钮禁用（`!activeAction || isLocked(activeAction)`），函数内部同样早退。
   - 删除后回退逻辑沿用 `list[index] ?? list[index - 1]`。
6. 所有列表变更通过替换整个数组触发 `defineModel` 更新（项目约定，避免 push/splice 不触发响应式）。

**代码来源**：模板与脚本可从现有 `table-action.vue` 直接复制后做上述裁剪，`ActionModel` 统一改用 `ActionButton` 类型。

### 2. 重构 `packages/page-neural/src/core/attrs/container/table-action.vue`

**模板**：整体替换为对 `buttons.vue` 的封装。

```vue
<template>
  <Buttons
    :model-value="model"
    :locked-ids="[MORE_ACTION_BTN_ID]"
    :overflow-after-id="MORE_ACTION_BTN_ID"
    @update:model-value="applyList"
  >
    <template #item-hint="{ action }">
      <span
        v-if="action.id === MORE_ACTION_BTN_ID"
        class="pointer-events-none absolute -top-7 left-full whitespace-nowrap text-xs text-gray-400 dark:text-gray-500"
      >
        【{{ action.content }}】后面的按钮在下拉中展示
      </span>
    </template>
  </Buttons>
</template>
```

**脚本**：仅保留「更多」相关逻辑，删除所有已下沉到 `buttons.vue` 的状态与交互：

保留：

- `model = defineModel<ActionModel[]>({ default: () => [] })`
- `attrs = useAttrs()` 与 `showActionCount`（第 185-189 行原样保留）
- `createMoreAction()`、`withMore(list)`、`applyList(list)`
- `watch(showActionCount, () => applyList(model.value), { immediate: true })`

删除：

- `realActions` / `displayActions`（`withMore` 内部已过滤「更多」，watch 改为直接传 `model.value`）
- `activeId`、`keyword`、`isFiltering`、`filteredActions`、`moreFilteredIndex`、`isOverflowIndex`、`isFirstOverflowIndex`、`activeAction`、`activeIndex`、`isMoreActive`
- `actionSchema`、`actionRules`、`onActionChange`、`addAction`、`selectAction`、`copyAction`、`removeActionWithConfirm`、`removeAction`、`sortableEl`、`useSortableList`
- 对应模板/导入（`NeuralIcon`、`NeuralForm`、`FormItemProps`、`useNeuralConfirm`、`generateId`、`preId`、`vRoughUnderline`、`Button`、`InputText`、`ScrollArea*`、`vTooltip`、`ref`、`useTemplateRef`）

导入调整：新增 `import Buttons from './buttons.vue';`，保留 `createButton`、`MORE_ACTION_BTN_ID`、`computed`、`useAttrs`、`watch`。

**行为等价性说明**

- `buttons.vue` 每次变更通过 `@update:model-value` 把完整列表（可能包含「更多」）交给 `applyList`，`withMore` 会先剔除「更多」再按当前 `showActionCount` 重新插入到正确索引，因此增删、复制、排序后「更多」位置始终正确。
- 编辑「更多」的属性时，列表中原对象 id 不变，`withMore` 通过 `existingMore` 保留其配置，不会丢失。
- `showActionCount` 变化时 watch 重新调用 `applyList`，实现「更多」的注入 / 移除与位置迁移，与现状一致。
- 「更多」不可复制/删除/拖拽、搜索时固定展示、其后按钮展示溢出标识线、顶部指引文案，均由 `buttons.vue` 的 `lockedIds` / `overflowAfterId` / `item-hint` 插槽承载，视觉效果与现状一致。

### 3. 不改动的文件

- [forms/table.ts](file:///d:/workspace/gritty-lots/packages/page-neural/src/core/forms/table.ts)：仍以 `renderComponent: TableActionAttrs` 挂载，无需修改。
- 渲染层 [action/index.vue](file:///d:/workspace/gritty-lots/packages/page-neural/src/render/table/cells/action/index.vue) 等消费端不受影响（数据结构未变）。

## 四、假设与决策

1. `buttons.vue` 放在与 `table-action.vue` 相同的 `core/attrs/container` 目录，作为属性配置组件使用，不加入 `components/index.ts` 的统一导出（与 `table-action.vue` 现状一致）。
2. 通用按钮模型直接复用 `ActionButton` 类型，不新增类型定义。
3. `lockedIds` 同时承担「禁止复制/删除/拖拽」与「搜索时始终展示」两种语义，因为当前唯一使用方「更多」同时需要这两点；后续若有不同诉求再拆分。
4. `overflowAfterId` 基于过滤后列表计算索引，与现有搜索时溢出标识行为保持一致。
5. 本次不新增「列表页面顶部操作按钮」的表单接线，只交付可复用组件与 `table-action.vue` 改造。

## 五、验证步骤

1. 类型 / 构建校验：
   - `pnpm --filter @gritty-lots/page-neural build`（含 `vue-tsc -b`），确认无类型错误。
   - `pnpm lint`、`pnpm format:check` 确认无新增告警/格式问题。
2. 功能验证（运行 `pnpm dev`，进入 admin 的 page-neural 页面，选中表格容器 → 操作列）：
   - 添加、复制、删除按钮正常；删除有确认弹层；无选中/选中「更多」时复制、删除禁用。
   - 搜索关键字过滤正常（空格多关键字、大小写不敏感）；搜索时「更多」仍展示且其后按钮有溢出标识。
   - 拖拽排序正常，且「更多」不可拖拽。
   - 选中按钮后右侧属性表单可编辑并实时回写；切换选中项表单内容正确。
   - 调整「展示按钮数量」：真实按钮数超过配置值时「更多」插入到对应索引，未超过时移除；修改数量后「更多」位置随之迁移。
   - 编辑「更多」文案后配置保留；增删真实按钮后「更多」位置与配置保持正确。
   - 暗黑模式下样式正常（边框、文字颜色）。
