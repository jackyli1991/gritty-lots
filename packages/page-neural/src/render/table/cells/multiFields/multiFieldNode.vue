<script setup lang="ts">
  import type { MultiFieldLayoutNode, TableColumnRender } from '@neural/types/table';
  import type { Component } from 'vue';
  import { computed } from 'vue';

  import ColorColumn from '../color/index.vue';
  import ImageColumn from '../image/index.vue';
  import LinkColumn from '../link/index.vue';
  import MultiTagColumn from '../multiTag/index.vue';
  import ProgressColumn from '../progress/index.vue';
  import StatusColumn from '../status/index.vue';
  import TagColumn from '../tag/index.vue';
  import TextColumn from '../text/index.vue';

  defineOptions({ name: 'MultiFieldNode' });

  interface Props {
    /** 当前布局节点 */
    node: MultiFieldLayoutNode;
    /** 当前行数据 */
    row: Record<string, unknown>;
    /** 同表列配置，用于按字段匹配单元格 */
    columns: TableColumnRender[];
  }

  const props = defineProps<Props>();

  /** 列类型 → 单元格组件映射 */
  const CELL_COMPONENTS: Record<string, Component> = {
    color: ColorColumn,
    image: ImageColumn,
    link: LinkColumn,
    multiTag: MultiTagColumn,
    progress: ProgressColumn,
    tag: TagColumn,
    text: TextColumn,
    status: StatusColumn,
  };

  /** 叶子字段匹配到的同表列 */
  const matchedColumn = computed(() => props.columns.find((col) => col.id === props.node.field));

  /** 叶子字段对应的单元格组件 */
  const cellComponent = computed(() =>
    matchedColumn.value ? CELL_COMPONENTS[matchedColumn.value.type] : undefined
  );
</script>

<template>
  <div
    class="flex min-w-0 shrink-0"
    :class="node.direction === 'x' ? 'flex-row items-center' : 'flex-col'"
    :style="{ gap: `${node.gap}px` }"
  >
    <!-- 容器节点：递归渲染子节点 -->
    <template v-if="node.children.length">
      <MultiFieldNode
        v-for="(child, index) in node.children"
        :key="index"
        :node="child"
        :row="row"
        :columns="columns"
      />
    </template>
    <!-- 叶子节点：按字段匹配同表列，复用该列的单元格组件 -->
    <component
      v-else-if="matchedColumn && cellComponent"
      :is="cellComponent"
      :row="row"
      :column="matchedColumn"
    />
    <span v-else class="min-w-0 truncate text-xs text-gray-400 dark:text-gray-500">
      {{ node.field || '-' }}
    </span>
  </div>
</template>
