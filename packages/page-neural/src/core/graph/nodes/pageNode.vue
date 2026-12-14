<script setup lang="ts">
  import { useGraphStore } from '@neural/store/graph';
  import type { GraphEntity, GraphNodeData } from '@neural/types';
  import { computed } from 'vue';

  import { DEFAULT_ICON, TYPE_THEME } from '../config';
  import BaseNode from './baseNode.vue';

  defineOptions({ name: 'GraphPageNode' });

  const props = defineProps<{ data: GraphNodeData }>();

  const graphStore = useGraphStore();

  // 依据 referId 反查页面展示信息
  const entity = computed<GraphEntity | undefined>(() =>
    graphStore.getGraphEntity(props.data.referId)
  );
</script>

<template>
  <BaseNode
    v-if="entity"
    :entity="entity"
    :referenced="data.referenced"
    :connected="data.connected"
    :selected="data.selected"
    :icon="DEFAULT_ICON.page"
    :theme="TYPE_THEME.page"
    show-bg-color
  />
</template>
