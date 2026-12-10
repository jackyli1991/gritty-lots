<script setup lang="ts">
  import { getPanelSplitter, percentFlexStyle } from '@neural/shared/layout';
  import { usePageNeuralStore } from '@neural/store';
  import { useLayoutStore } from '@neural/store/layout';
  import type { LayoutSplitterNode, LayoutPanelNode } from '@neural/types';
  import { storeToRefs } from 'pinia';
  import { computed } from 'vue';

  // 布局缩略图：等比缩略布局树，悬停画布面板时对应色块高亮；直接展示缩略主体
  defineOptions({ name: 'MiniMaps' });

  const props = defineProps<{
    node?: LayoutSplitterNode; // 当前缩略渲染的分隔器节点，缺省渲染 store 中的根布局
  }>();

  const pageNeuralStore = usePageNeuralStore();
  const layoutStore = useLayoutStore();
  const { hoveredPanelId, treeHoveredPanelId, layoutEditorVisible } = storeToRefs(layoutStore);
  const { selectedContainerId } = storeToRefs(pageNeuralStore);

  const isHorizontal = computed(() => props.node?.layout === 'horizontal');

  // 当前面板是否激活
  function isPanelActive(panel: LayoutPanelNode) {
    if (layoutEditorVisible.value) {
      return hoveredPanelId.value === panel.id || treeHoveredPanelId.value === panel.id;
    } else {
      return selectedContainerId.value === panel.containerId;
    }
  }
</script>

<template>
  <!-- 缩略主体：gap-px 露出的容器背景充当分割线 -->
  <div
    class="flex h-full w-full gap-px overflow-hidden bg-gray-300 dark:bg-gray-600"
    :class="isHorizontal ? '' : 'flex-col'"
  >
    <div
      v-for="panel in node?.children || []"
      :key="panel.id"
      class="min-h-0 min-w-0"
      :style="percentFlexStyle(panel)"
    >
      <!-- 嵌套分隔器：递归缩略 -->
      <MiniMaps v-if="getPanelSplitter(panel)" :node="getPanelSplitter(panel)!" />
      <!-- 叶子面板：色块，悬停面板高亮 -->
      <div
        v-else
        class="h-full w-full transition-colors"
        :class="isPanelActive(panel) ? 'bg-(--p-primary-500)' : 'bg-gray-100 dark:bg-gray-800'"
      ></div>
    </div>
  </div>
</template>
