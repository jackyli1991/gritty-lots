<script setup lang="ts">
  import type { MultiFieldLayoutNode, TableColumnRender } from '@neural/types/table';
  import type { ComputedRef } from 'vue';
  import { computed, inject } from 'vue';

  import MultiFieldNode from './multiFieldNode.vue';

  interface Props {
    /** 当前行数据 */
    row: Record<string, unknown>;
    /** 当前列配置，fields 为多字段布局配置 */
    column: TableColumnRender;
  }

  const props = defineProps<Props>();

  /** 同表列配置由表格容器注入，用于按字段匹配单元格组件 */
  const columns = inject<ComputedRef<TableColumnRender[]>>(
    'page-table-columns',
    computed(() => [])
  );

  /** 多字段布局根节点；兼容历史配置为空的情况 */
  const layout = computed<MultiFieldLayoutNode | null>(() => {
    const value = props.column.fields as MultiFieldLayoutNode | undefined;
    return value && Array.isArray(value.children) ? value : null;
  });
</script>

<template>
  <MultiFieldNode v-if="layout" :node="layout" :row="row" :columns="columns" />
  <span v-else class="text-gray-400">-</span>
</template>
