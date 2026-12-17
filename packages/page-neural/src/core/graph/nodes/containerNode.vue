<script setup lang="ts">
  import { usePageNeuralStore } from '@neural/store';
  import { useGraphStore } from '@neural/store/graph';
  import type { GraphEntity, GraphNodeData } from '@neural/types';
  import { computed } from 'vue';

  import { graphPageNodes } from '../actions';
  import { BUTTON_GAP, BUTTON_HEIGHT, CARD_HEIGHT, SHELL_WIDTH } from '../config';
  import BaseNode from './baseNode.vue';

  defineOptions({ name: 'GraphContainerNode' });

  const props = defineProps<{ data: GraphNodeData }>();

  const pageNeuralStore = usePageNeuralStore();
  const graphStore = useGraphStore();

  // 依据 referId 反查容器展示信息
  const entity = computed<GraphEntity | undefined>(() =>
    graphStore.getGraphEntity(props.data.referId)
  );

  // 容器子类型对应的句柄配置
  const handles = computed(() => graphPageNodes[entity.value?.subType ?? '']?.handles);

  // 容器子类型对应的拖拽连线配置
  const dragHandles = computed(
    () => graphPageNodes[entity.value?.subType ?? '']?.handleDragConnect
  );

  // 嵌套的按钮子节点数量：表格容器的按钮排列在容器卡片右侧
  const childButtonCount = computed(
    () =>
      pageNeuralStore.nodes.filter(
        (node) =>
          node.parentNode === props.data.nodeId &&
          graphStore.getGraphEntity(node.referId)?.type === 'button'
      ).length
  );

  // 分组框尺寸：覆盖容器卡片与右侧按钮区域，同时作为按钮拖拽范围（extent: 'parent'）的边界
  // 按钮自 y=8 起按 32px 行距排列，单行高约 28px
  const shellStyle = computed(() => {
    if (!childButtonCount.value) return {};
    return {
      width: SHELL_WIDTH + 'px',
      height: `${Math.max(CARD_HEIGHT, childButtonCount.value * (BUTTON_GAP + BUTTON_HEIGHT) - BUTTON_GAP)}px`,
    };
  });
</script>

<template>
  <div v-if="entity" class="relative" :style="shellStyle">
    <!-- 分组背景：把表格容器卡片与其下按钮节点框在一起 -->
    <div
      v-if="childButtonCount"
      aria-hidden="true"
      class="pointer-events-none absolute -inset-2 rounded-xl border border-dashed border-gray-200 bg-gray-50/70 dark:border-gray-700 dark:bg-gray-800/40"
    />

    <BaseNode
      class="relative"
      :entity="entity"
      :referenced="data.referenced"
      :connected="data.connected"
      :selected="data.selected"
      :icon="entity.icon"
      :theme="entity.theme"
      :handles="handles"
      :drag-handles="dragHandles"
    />
  </div>
</template>
