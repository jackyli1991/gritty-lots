<script setup lang="ts">
  import { nodeTypes } from '@neural/data/const';
  import { useGraphStore } from '@neural/store/graph';
  import type { GraphEntity, GraphNodeData } from '@neural/types';
  import { computed } from 'vue';

  import { graphPageNodes } from '../actions';
  import BaseNode from './baseNode.vue';

  defineOptions({ name: 'GraphPageNode' });

  const props = defineProps<{ data: GraphNodeData }>();

  const graphStore = useGraphStore();

  // 依据 referId 反查页面展示信息
  const entity = computed<GraphEntity | undefined>(() =>
    graphStore.getGraphEntity(props.data.referId)
  );

  // 页面节点句柄配置
  const handles = computed(() => graphPageNodes[nodeTypes.page]?.handles);

  // 页面节点拖拽连线配置
  const dragHandles = computed(() => graphPageNodes[nodeTypes.page]?.handleDragConnect);
</script>

<template>
  <BaseNode
    v-if="entity"
    :entity="entity"
    :referenced="data.referenced"
    :connected="data.connected"
    :selected="data.selected"
    :icon="entity.icon"
    :theme="entity.theme"
    :handles="handles"
    :drag-handles="dragHandles"
    show-bg-color
  />
</template>
