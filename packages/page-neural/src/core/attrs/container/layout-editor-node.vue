<script setup lang="ts">
  import type { MultiFieldLayoutNode } from '@neural/types/table';
  import { computed } from 'vue';

  defineOptions({ name: 'LayoutEditorNode' });

  const props = defineProps<{
    node: MultiFieldLayoutNode;
    selected: MultiFieldLayoutNode | null;
  }>();

  const emit = defineEmits<{
    (event: 'select', node: MultiFieldLayoutNode): void;
  }>();

  /** 无子节点的节点视为叶子字段块 */
  const isLeaf = computed(() => props.node.children.length === 0);

  /** 是否为当前选中节点 */
  const isSelected = computed(() => props.selected === props.node);

  /** 直接子节点是否被选中：用于给父容器加实线高亮 */
  const isChildSelected = computed(
    () => !!props.selected && props.node.children.includes(props.selected)
  );
</script>

<template>
  <div
    class="flex min-h-0 min-w-0 flex-1 rounded-md transition-colors"
    :class="[
      node.direction === 'x' ? 'flex-row' : 'flex-col',
      isLeaf
        ? 'cursor-pointer items-center justify-center overflow-hidden border border-dashed border-gray-300 bg-gray-100 hover:border-(--p-primary-500) dark:border-gray-600 dark:bg-gray-800'
        : '',
      isSelected && isLeaf ? '[outline:2px_solid_var(--p-primary-500)] -outline-offset-2' : '',
      isSelected && !isLeaf ? '[outline:2px_dashed_var(--p-primary-500)] -outline-offset-2' : '',
      isChildSelected ? '[outline:1px_dashed_var(--p-primary-500)] -outline-offset-1' : '',
    ]"
    :style="{ gap: `${node.gap}px` }"
    @click.stop="emit('select', node)"
  >
    <!-- 叶子字段块：暂仅展示占位文案，字段绑定后续实现 -->
    <span v-if="isLeaf" class="truncate px-2 text-xs text-gray-400 dark:text-gray-500">
      {{ node.field || '字段' }}
    </span>
    <!-- 递归渲染子节点 -->
    <LayoutEditorNode
      v-for="(child, index) in node.children"
      :key="index"
      :node="child"
      :selected="selected"
      @select="emit('select', $event)"
    />
  </div>
</template>
