<script lang="ts">
  // 信息行配置：可编辑行编辑完成后通过 save 事件把新值回传给父组件保存
  export interface NodeInfoRow {
    label: string; // 信息项名称
    value?: string; // 信息项展示值
    editable?: boolean; // 是否可编辑
    showTag?: boolean; // 是否以标签形式展示
    field?: string; // 可编辑行对应的实体字段名，保存时回传给父组件
  }
</script>

<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import InputText from 'primevue/inputtext';
  import Tag from 'primevue/tag';
  import { ref } from 'vue';

  // 节点信息：按 rows 渲染信息行，支持可编辑行与标签行
  defineOptions({ name: 'NodeInfo' });

  defineProps<{
    rows: NodeInfoRow[];
  }>();

  const emit = defineEmits<{
    (e: 'save', row: NodeInfoRow, value: string): void;
  }>();

  // 正在编辑的行索引，-1 表示当前无编辑行
  const editingIndex = ref(-1);

  // 编辑草稿，失焦时统一提交
  const draft = ref('');

  /** 编辑框挂载后自动聚焦 */
  function focusInput(el: unknown) {
    const input = (el as { $el?: HTMLInputElement } | null)?.$el;
    input?.focus();
  }

  /** 进入编辑态并回填当前值 */
  function startEdit(index: number, row: NodeInfoRow) {
    draft.value = row.value ?? '';
    editingIndex.value = index;
  }

  /** 退出编辑态并提交，值未变化或为空白时不提交 */
  function commitEdit(row: NodeInfoRow) {
    editingIndex.value = -1;
    const value = draft.value.trim();
    if (value && value !== row.value) emit('save', row, value);
  }
</script>

<template>
  <div v-for="(row, index) in rows" :key="row.label" class="flex items-center gap-2">
    <span class="w-16 shrink-0 text-gray-400 dark:text-gray-500">{{ row.label }}</span>
    <!-- 可编辑行：编辑态显示输入框，展示态显示文字 + 编辑图标 -->
    <template v-if="row.editable">
      <InputText
        v-if="editingIndex === index"
        :ref="focusInput"
        v-model="draft"
        size="small"
        class="min-w-0 flex-1 text-xs"
        maxlength="20"
        @blur="commitEdit(row)"
      />
      <template v-else>
        <span class="min-w-0 flex-1 truncate text-gray-700 dark:text-gray-200">
          {{ row.value || '-' }}
        </span>
        <NeuralIcon
          name="Pencil"
          :size="13"
          class="shrink-0 text-gray-400 hover:text-(--p-primary-500)"
          @click="startEdit(index, row)"
        />
      </template>
    </template>
    <!-- 标签行 -->
    <Tag v-else-if="row.showTag" :value="row.value || '-'" size="small" severity="secondary" />
    <!-- 普通只读行 -->
    <span v-else class="break-all text-gray-700 dark:text-gray-200">{{ row.value || '-' }}</span>
  </div>
</template>
