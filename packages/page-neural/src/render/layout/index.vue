<script setup lang="ts">
  import Container from '@neural/render/container/index.vue';
  import { getPanelSplitter, panelFlexStyle, splitteStyle } from '@neural/shared/layout';
  import type { LayoutSplitterNode } from '@neural/types';
  import { computed } from 'vue';

  // 布局运行时渲染：按布局树数据以 flex 布局纯展示（无编辑交互），编辑态见 core/layout
  defineOptions({ name: 'LayoutRender' });

  const props = defineProps<{
    node?: LayoutSplitterNode; // 待渲染的分隔器节点，缺省渲染 store 中的根布局
  }>();

  const isHorizontal = computed(() => props.node?.layout === 'horizontal');
</script>

<template>
  <!-- gap-px 露出的容器背景充当分割线，与编辑态的 gutter 对应 -->
  <div
    class="p-neural-layout flex h-full w-full gap-px"
    :class="isHorizontal ? '' : 'flex-col'"
    :style="splitteStyle(node)"
  >
    <div
      v-for="panel in node?.children ?? []"
      :key="panel.id"
      class="p-neural-layout-panel min-h-0 min-w-0"
      :style="panelFlexStyle(panel)"
    >
      <!-- 嵌套分隔器：递归渲染 -->
      <LayoutRender v-if="getPanelSplitter(panel)" :node="getPanelSplitter(panel)!" />
      <!-- 叶子面板：渲染对应的根容器（容器内部会递归渲染 children 子树） -->
      <Container v-else-if="panel.containerId" :id="panel.containerId" />
    </div>
  </div>
</template>
