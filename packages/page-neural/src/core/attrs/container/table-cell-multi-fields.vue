<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import { nestedFormControl } from '@neural/composables/useForm';
  import { useOverlayAppendTo } from '@neural/composables/useOverlayAppendTo';
  import { DATA_COLUMN_TYPES } from '@neural/data/table';
  import { usePageNeuralStore } from '@neural/store';
  import { useContainerStore } from '@neural/store/container';
  import type { MultiFieldLayoutNode, TableColumn } from '@neural/types/table';
  import Button from 'primevue/button';
  import InputNumber from 'primevue/inputnumber';
  import Select from 'primevue/select';
  import { computed, ref, watch } from 'vue';

  import LayoutEditorNode from './layout-editor-node.vue';
  import { createMultiFieldLayout, createMultiFieldLeaf } from './utils';

  const pageNeuralStore = usePageNeuralStore();
  const containerStore = useContainerStore();

  /** 多字段列布局根节点，与表单 fields 字段双向绑定 */
  const modelValue = defineModel<MultiFieldLayoutNode>();

  /** 初始进入或父组件更新时，若 v-model 传入的是字符串则自动归一化为数组 */
  watch(
    () => modelValue.value as unknown,
    (value) => {
      if (!value) {
        console.warn('v-model 为空，已自动归一化为默认布局对象');
        modelValue.value = createMultiFieldLayout();
      }
    },
    { immediate: true, once: true }
  );

  // 独立窗口模式下把覆盖层渲染到新窗口内，未提供时保持默认 body
  const appendTo = useOverlayAppendTo();

  /** 当前选中的布局节点：叶子用于拆分/追加，容器用于设置间距 */
  const selected = ref<MultiFieldLayoutNode | null>(null);

  // 表格列
  const columns = computed(() => {
    const activeId = containerStore.activeContainerId;
    const cols = pageNeuralStore.getContainer(activeId)?.props?.containerModel?.columns || [];
    return cols
      .filter(
        (item: TableColumn) => DATA_COLUMN_TYPES.has(item.type) && item.type !== 'multiFields'
      )
      .map((item: TableColumn) => ({
        label: item.title || '未命名',
        value: item.id || '',
      }));
  });

  /** 提交布局变更：以新根对象回写 modelValue，触发 v-model 更新 */
  function commit() {
    const previous = modelValue.value;
    const next = { ...previous };
    modelValue.value = next as MultiFieldLayoutNode;
    // 根节点被选中时同步到新根对象，避免选中态失效
    if (selected.value === previous) selected.value = next as MultiFieldLayoutNode;
  }

  /** 选中项是否为叶子节点 */
  const isLeafSelected = computed(() => !!selected.value && selected.value.children.length === 0);

  /** 选中项是否为容器节点 */
  const isContainerSelected = computed(
    () => !!selected.value && selected.value.children.length > 0
  );

  /** 深度优先查找目标节点的父容器 */
  function findParent(
    node: MultiFieldLayoutNode | undefined,
    target: MultiFieldLayoutNode | undefined
  ): MultiFieldLayoutNode | null {
    if (!node || !target) return null;
    if (node.children.includes(target)) return node;
    for (const child of node.children) {
      const parent = findParent(child, target);
      if (parent) return parent;
    }
    return null;
  }

  /** 拆分选中的叶子：用新容器包裹原叶子，并追加一个空白叶子 */
  function splitLeaf(direction: 'x' | 'y') {
    const leaf = selected.value;
    if (!leaf || leaf.children.length > 0) return;
    const parent = findParent(modelValue.value, leaf);
    const container: MultiFieldLayoutNode = {
      direction,
      gap: 8,
      field: '',
      children: [leaf, createMultiFieldLeaf()],
    };
    if (parent) {
      parent.children.splice(parent.children.indexOf(leaf), 1, container);
    } else if (leaf === modelValue.value) {
      // 根节点无子节点时自身即叶子：直接替换根节点
      modelValue.value = container;
      selected.value = container.children[1];
      return;
    } else {
      return;
    }
    selected.value = container.children[1];
    commit();
  }

  /** 在选中叶子的父容器中追加一个空白叶子，方向跟随父容器 */
  function appendLeaf() {
    const leaf = selected.value;
    if (!leaf || leaf.children.length > 0) return;
    const parent = findParent(modelValue.value, leaf);
    if (!parent) return;
    const next = createMultiFieldLeaf();
    parent.children.push(next);
    selected.value = next;
    commit();
  }

  /** 删除选中的叶子：从父容器移除，并选中相邻节点 */
  function removeLeaf() {
    const leaf = selected.value;
    if (!leaf || leaf.children.length > 0) return;
    const parent = findParent(modelValue.value, leaf);
    if (!parent) return;
    const index = parent.children.indexOf(leaf);
    parent.children.splice(index, 1);
    selected.value = parent.children[index] ?? parent.children[index - 1] ?? parent;
    commit();
  }

  /** 同步选中容器的间距 */
  function updateGap(value: number | null | undefined) {
    if (!selected.value) return;
    selected.value.gap = value ?? 0;
    commit();
  }

  /** 同步选中叶子绑定的字段 */
  function updateField(value: string | null | undefined) {
    if (!selected.value) return;
    selected.value.field = value ?? '';
    commit();
  }
</script>

<template>
  <div class="flex flex-col gap-2">
    <!-- 工具条：对选中叶子拆分/追加，选中容器时设置间距 -->
    <div class="flex flex-wrap items-center gap-2">
      <Button size="small" text :disabled="!isLeafSelected" @click="splitLeaf('x')">
        <NeuralIcon name="StretchVertical" />
        横向拆分
      </Button>
      <Button size="small" text :disabled="!isLeafSelected" @click="splitLeaf('y')">
        <NeuralIcon name="StretchHorizontal" />
        纵向拆分
      </Button>
      <Button size="small" text :disabled="!isLeafSelected" @click="appendLeaf">
        <NeuralIcon name="Grid2x2Plus" />
        追加子项
      </Button>
      <Button size="small" severity="danger" text :disabled="!isLeafSelected" @click="removeLeaf">
        <NeuralIcon name="Delete" />
        删除
      </Button>
      <div v-if="isContainerSelected" class="ml-auto flex items-center gap-2">
        <span class="text-xs whitespace-nowrap text-gray-500 dark:text-gray-400">间距</span>
        <InputNumber
          class="w-22!"
          :model-value="selected?.gap ?? 0"
          size="small"
          :min="4"
          :max="20"
          show-buttons
          fluid
          suffix="px"
          :form-control="nestedFormControl"
          @update:model-value="updateGap"
        />
      </div>
      <div v-else-if="isLeafSelected" class="ml-auto flex items-center gap-2">
        <span class="text-xs whitespace-nowrap text-gray-500 dark:text-gray-400">字段</span>
        <Select
          class="w-40"
          :append-to="appendTo"
          :model-value="selected?.field ?? ''"
          :options="columns"
          option-label="label"
          option-value="value"
          placeholder="选择字段"
          size="small"
          :form-control="nestedFormControl"
          @update:model-value="updateField"
        />
      </div>
    </div>
    <!-- 布局编辑区 -->
    <div
      v-if="modelValue"
      class="flex min-h-40 rounded-md bg-gray-50 dark:border-gray-700 dark:bg-gray-900/40"
    >
      <LayoutEditorNode
        :node="modelValue"
        :selected="selected"
        :columns="columns"
        @select="selected = $event"
      />
    </div>
    <p class="text-xs text-gray-400 dark:text-gray-500">
      点击字段块后可拆分或追加，点击父容器可设置间距
    </p>
  </div>
</template>
