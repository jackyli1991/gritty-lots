<script setup lang="ts">
  import { usePageNeuralStore } from '@neural/store';
  import { useGraphStore } from '@neural/store/graph';
  import type { GraphEntityType, GraphNodeData } from '@neural/types';
  import { Background } from '@vue-flow/background';
  import { Controls } from '@vue-flow/controls';
  import { MarkerType, VueFlow, type Edge, type Node } from '@vue-flow/core';
  import { MiniMap } from '@vue-flow/minimap';
  import { computed } from 'vue';

  import ContainerNode from './nodes/containerNode.vue';
  import DataNode from './nodes/dataNode.vue';
  import LayoutNode from './nodes/layoutNode.vue';
  import PageNode from './nodes/pageNode.vue';

  defineOptions({ name: 'NeuralGraphFlow' });

  const pageNeuralStore = usePageNeuralStore();
  const graphStore = useGraphStore();

  // 分层布局：按实体类型分列，列内纵向堆叠
  const TYPE_ORDER: GraphEntityType[] = ['page', 'layout', 'container', 'data'];
  const COLUMN_WIDTH = 300;
  const ROW_HEIGHT = 120;

  // 节点类型 → 渲染组件（Vue Flow 的 NodeComponent 要求完整节点 props，此处只关心 data）
  const nodeTypes: Record<string, any> = {
    page: PageNode,
    layout: LayoutNode,
    container: ContainerNode,
    data: DataNode,
  };

  // 已引用节点：作为任意一条边的 target 出现
  const referencedIds = computed(() => new Set(pageNeuralStore.edges.map((edge) => edge.target)));

  const nodes = computed<Node<GraphNodeData>[]>(() => {
    // 每种类型当前已占用的行数
    const rowMap = new Map<GraphEntityType, number>();

    return pageNeuralStore.nodes.reduce<Node<GraphNodeData>[]>((result, node) => {
      const entity = graphStore.getGraphEntity(node.referId);
      if (!entity) return result;

      const row = rowMap.get(entity.type) ?? 0;
      rowMap.set(entity.type, row + 1);

      result.push({
        id: node.nodeId,
        type: entity.type,
        position: { x: TYPE_ORDER.indexOf(entity.type) * COLUMN_WIDTH, y: row * ROW_HEIGHT },
        data: {
          nodeId: node.nodeId,
          referId: node.referId,
          referenced: referencedIds.value.has(node.nodeId),
        },
      });
      return result;
    }, []);
  });

  const edges = computed<Edge[]>(() =>
    pageNeuralStore.edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      type: 'smoothstep',
      markerEnd: MarkerType.ArrowClosed,
    }))
  );

  // 进入流程图时按当前实体引用关系重建节点与边；同步执行，保证首帧即可自适应视图
  graphStore.buildGraph();
</script>

<template>
  <div class="absolute inset-0 z-40 h-full w-full bg-white dark:bg-gray-950">
    <VueFlow
      :nodes="nodes"
      :edges="edges"
      :node-types="nodeTypes"
      fit-view-on-init
      :min-zoom="0.2"
      :max-zoom="2"
    >
      <Background />
      <Controls />
      <MiniMap />
    </VueFlow>
  </div>
</template>

<style scoped>
  /* 自定义节点自带内外边距与背景，关闭 vue-flow 默认节点容器样式 */
  :deep(.vue-flow__node) {
    padding: 0;
    border: none;
    background: transparent;
    font-size: inherit;
  }
</style>
