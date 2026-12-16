<script setup lang="ts">
  import { useSortableList } from '@neural/composables/useSortableList';
  import { nestedFormControl } from '@neural/data/form';
  import type { Field, CustomField } from '@neural/types/table';
  import { computedAsync } from '@vueuse/core';
  import { isFunction } from 'lodash-es';
  import Button from 'primevue/button';
  import InputText from 'primevue/inputtext';
  import Tag from 'primevue/tag';
  import type { TreeNode } from 'primevue/treenode';
  import TreeSelect from 'primevue/treeselect';
  import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';

  import NeuralIcon from '../icon';

  defineOptions({ inheritAttrs: false });

  type SelectionMode = 'single' | 'multiple' | 'checkbox';

  /** checkbox 模式下 TreeSelect 的选中状态结构 */
  interface CheckboxState {
    checked: boolean;
    partialChecked: boolean;
  }

  interface Props {
    /** 真实嵌套数据对象，或返回该对象（可异步）的函数，用于解析字段层级 */
    data?:
      | Record<string, unknown>
      | (() => Record<string, unknown> | Promise<Record<string, unknown>>);
    /** 选择模式，与 TreeSelect 保持一致 */
    selectionMode?: SelectionMode;
    /** 是否允许自定义添加选项 */
    customOption?: boolean;
  }

  const props = withDefaults(defineProps<Props>(), {
    data: undefined,
    selectionMode: 'single',
    customOption: false,
  });

  /** 兼容对象与函数（支持异步）两种 data 传参形式 */
  const resolvedData = computedAsync<Record<string, unknown>>(async () => {
    const raw = props.data;
    if (isFunction(raw)) return await raw();
    return raw ?? {};
  }, {});

  const modelValue = defineModel<Field[]>({ default: () => [] });

  /** 初始进入或父组件更新时，若 v-model 传入的是字符串则自动归一化为数组 */
  watch(
    () => modelValue.value as unknown,
    (value) => {
      if (typeof value === 'string') {
        modelValue.value = [value];
      }
    },
    { immediate: true, once: true }
  );

  /** 归一化后的已选值列表（兼容初始字符串） */
  const selectedValues = computed<Field[]>(() => {
    const value = modelValue.value;
    if (typeof value === 'string') return value ? [value] : [];
    return value ?? [];
  });

  function isCustomValue(item: Field): item is CustomField {
    return typeof item === 'object' && item !== null && item.type === 'custom';
  }

  /** 已选值的展示文本 */
  function getItemText(item: Field): string {
    return isCustomValue(item) ? item.value : item;
  }

  /** 已选值的唯一 key */
  function getItemKey(item: Field): string {
    return isCustomValue(item) ? `custom:${item.value}` : `field:${item}`;
  }

  /** 字段路径连接符；字段名含 "." 时存在撞 key 的边界情况，按约定忽略 */
  const PATH_SEPARATOR = '.';

  function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  /** 递归解析数据对象：数组整体作为一个字段，对象继续展开子节点 */
  function buildNodes(data: Record<string, unknown>, parentPath = ''): TreeNode[] {
    return Object.entries(data).map(([field, value]) => {
      const path = parentPath ? `${parentPath}${PATH_SEPARATOR}${field}` : field;
      const children = isPlainObject(value) ? buildNodes(value, path) : [];

      return {
        key: path,
        label: field,
        ...(children.length ? { children } : {}),
      };
    });
  }

  /** 树形选项：所有层级均可选中 */
  const options = computed<TreeNode[]>(() => buildNodes(resolvedData.value));

  /** 树中存在的字段路径集合，用于区分树选项与自定义值 */
  const optionKeys = computed(() => {
    const keys = new Set<string>();

    const walk = (nodes: TreeNode[]) => {
      for (const node of nodes) {
        keys.add(String(node.key));
        if (node.children?.length) walk(node.children);
      }
    };

    walk(options.value);

    return keys;
  });

  /** 是否为树中存在的字段路径（用于区分 Tag 与普通 span） */
  function isTreeValue(item: Field): item is string {
    return typeof item === 'string' && optionKeys.value.has(item);
  }

  /** modelValue → TreeSelect 需要的 selectionKeys（仅树选项字符串参与） */
  const selectionKeys = computed<Record<string, boolean | CheckboxState>>(() => {
    const keys: Record<string, boolean | CheckboxState> = {};

    for (const item of selectedValues.value) {
      if (typeof item !== 'string') continue;

      keys[item] =
        props.selectionMode === 'checkbox' ? { checked: true, partialChecked: false } : true;
    }

    return keys;
  });

  /** TreeSelect 的 selectionKeys → 已选值，保留自定义项 */
  function onSelectionChange(keys: Record<string, unknown> | null) {
    const treeValues: string[] = [];

    for (const [key, state] of Object.entries(keys ?? {})) {
      if (state === true) treeValues.push(key);
      else if (state && typeof state === 'object' && (state as CheckboxState).checked)
        treeValues.push(key);
    }

    modelValue.value = [...selectedValues.value.filter(isCustomValue), ...treeValues];
  }

  /** value 区域是否展示「新增自定义项」输入框 */
  const addingInValue = ref(false);

  /** value 区域新增输入内容 */
  const valueCustomInput = ref('');

  /** 新增输入框引用 */
  const valueInputRef = ref<{ $el?: HTMLInputElement } | null>(null);

  /** 正在编辑的自定义项 key（null 表示当前无编辑态） */
  const editingKey = ref<string | null>(null);

  /** 编辑中的临时文本 */
  const editingText = ref('');

  /** 编辑输入框 DOM 引用：以自定义项 key 为索引，配合函数 ref 精确定位当前编辑项 */
  const editInputEls = new Map<string, HTMLInputElement>();

  function setEditInputRef(key: string, el: unknown) {
    if (el && typeof el === 'object' && '$el' in el) {
      editInputEls.set(key, (el as { $el: HTMLInputElement }).$el);
    } else {
      editInputEls.delete(key);
    }
  }

  /** 点击 value 区域「添加」：展示输入框并自动聚焦 */
  async function startValueAdd() {
    cancelEdit();
    addingInValue.value = true;
    await nextTick();
    valueInputRef.value?.$el?.focus();
  }

  /** 回车/失焦确认新增：以 { type: 'custom', value } 追加，自动去空白、去重 */
  function confirmValueAdd() {
    const value = valueCustomInput.value.trim();
    addingInValue.value = false;
    valueCustomInput.value = '';

    if (!value) return;
    if (selectedValues.value.some((item) => getItemText(item) === value)) return;

    modelValue.value = [...selectedValues.value, { type: 'custom', value }];
  }

  /** 取消新增 */
  function cancelValueAdd() {
    addingInValue.value = false;
    valueCustomInput.value = '';
  }

  /** 点击自定义项：进入内联编辑态 */
  async function startEdit(item: CustomField) {
    addingInValue.value = false;
    valueCustomInput.value = '';
    const key = getItemKey(item);
    editingKey.value = key;
    editingText.value = item.value;
    await nextTick();
    editInputEls.get(key)?.focus();
  }

  /** 取消编辑，丢弃临时文本 */
  function cancelEdit() {
    editingKey.value = null;
    editingText.value = '';
  }

  /** 回车/失焦保存编辑：写回对应自定义项，自动去空白、去重 */
  function confirmEdit(index: number) {
    const value = editingText.value.trim();
    const key = editingKey.value;
    cancelEdit();

    if (!key || !value) return;

    const list = [...selectedValues.value];
    const current = list[index];
    // 索引处必须仍是进入编辑时的那一项，避免外部变更导致误写
    if (!isCustomValue(current) || getItemKey(current) !== key) return;
    // 与其它项文本重复则放弃保存
    if (list.some((item, itemIndex) => itemIndex !== index && getItemText(item) === value)) return;

    list[index] = { type: 'custom', value };
    modelValue.value = list;
  }

  /** 按索引删除单个已选值 */
  function removeValue(index: number) {
    modelValue.value = selectedValues.value.filter((_, itemIndex) => itemIndex !== index);
  }

  /** 拖拽排序容器 */
  const sortableEl = useTemplateRef<HTMLElement>('sortableEl');

  /** 已选值拖拽排序：按拖拽索引重排数组 */
  const { option: setSortableOption } = useSortableList(sortableEl, {
    onMove(from, to) {
      const list = [...selectedValues.value];
      const [moved] = list.splice(from, 1);
      list.splice(to, 0, moved);
      modelValue.value = list;
    },
  });

  /** 编辑或新增期间禁用拖拽，避免输入框与 SortableJS 抢事件 */
  watch([addingInValue, editingKey], ([adding, editing]) => {
    setSortableOption('disabled', adding || editing !== null);
  });
</script>

<template>
  <TreeSelect
    :modelValue="selectionKeys"
    :options="options"
    :selection-mode="selectionMode"
    v-bind="$attrs"
    :formControl="nestedFormControl"
    @update:modelValue="onSelectionChange"
  >
    <!-- 回显：树选项用 Tag；自定义项支持点击内联编辑；value 区域支持自定义新增 -->
    <template #value="{ placeholder }">
      <div ref="sortableEl" class="flex flex-wrap items-center gap-1">
        <div
          v-for="(item, index) in selectedValues"
          :key="getItemKey(item)"
          data-sortable-item
          class="inline-flex cursor-grab -mt-1 -mb-1"
        >
          <!-- 自定义项编辑态 -->
          <InputText
            v-if="isCustomValue(item) && editingKey === getItemKey(item)"
            :ref="(el) => setEditInputRef(getItemKey(item), el)"
            v-model="editingText"
            size="small"
            class="w-24 min-w-0 py-0!"
            :formControl="nestedFormControl"
            @click.stop
            @mousedown.stop
            @touchstart.stop
            @keydown.enter.stop.prevent="confirmEdit(index)"
            @keydown.esc.stop.prevent="cancelEdit"
            @blur="confirmEdit(index)"
          />

          <!-- 树选项：Tag + 删除 -->
          <Tag v-else-if="isTreeValue(item)" severity="secondary" class="max-w-full">
            <span class="inline-flex min-w-0 items-center gap-1">
              <span class="truncate">{{ item }}</span>
              <NeuralIcon
                name="X"
                :size="12"
                :label="`移除 ${item}`"
                class="shrink-0"
                @click.stop="removeValue(index)"
              />
            </span>
          </Tag>

          <!-- 其它项（含自定义项）：自定义项点击文本进入编辑 + 删除 -->
          <span
            v-else
            class="inline-flex min-w-0 items-center gap-1 text-xs px-1.5 py-0.5 rounded-md text-gray-700 dark:text-gray-200"
          >
            <span
              class="truncate"
              :class="isCustomValue(item) ? 'cursor-text' : ''"
              :title="isCustomValue(item) ? '点击编辑' : undefined"
              @click.stop="isCustomValue(item) && startEdit(item)"
              @mousedown.stop
              @touchstart.stop
              >{{ getItemText(item) }}</span
            >
            <NeuralIcon
              name="X"
              :size="12"
              :label="`移除 ${getItemText(item)}`"
              class="shrink-0"
              @click.stop="removeValue(index)"
            />
          </span>
        </div>

        <!-- value 区域内新增自定义项：按钮 → 输入框（自动聚焦）→ 回车/失焦写入 -->
        <template v-if="customOption">
          <InputText
            v-if="addingInValue"
            ref="valueInputRef"
            v-model="valueCustomInput"
            size="small"
            placeholder="输入后回车"
            class="w-24 min-w-0 py-0!"
            :formControl="nestedFormControl"
            @click.stop
            @mousedown.stop
            @touchstart.stop
            @keydown.enter.stop.prevent="confirmValueAdd"
            @keydown.esc.stop.prevent="cancelValueAdd"
            @blur="confirmValueAdd"
          />
          <Button
            v-else
            text
            icon-only
            size="small"
            class="py-0!"
            @click.stop="startValueAdd"
            @mousedown.stop
            @touchstart.stop
          >
            <NeuralIcon name="Plus" :size="14" />
          </Button>
        </template>

        <span
          v-if="!selectedValues.length && !addingInValue"
          class="text-gray-400 dark:text-gray-500"
          >{{ placeholder }}</span
        >
      </div>
    </template>
  </TreeSelect>
</template>
