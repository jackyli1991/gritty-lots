<script setup lang="ts">
  import { usePageNeuralStore } from '@neural/store';
  import { useGraphStore } from '@neural/store/graph';
  import type { GraphEntityType, GraphNodeData } from '@neural/types';
  import { Background } from '@vue-flow/background';
  import { Controls } from '@vue-flow/controls';
  import { MarkerType, VueFlow, type Edge, type Node, type NodeMouseEvent } from '@vue-flow/core';
  import { MiniMap } from '@vue-flow/minimap';
  import { computed, ref } from 'vue';

  // import RoutingEdge from './edges/routingEdge.vue';
  import ContainerNode from './nodes/containerNode.vue';
  import DataNode from './nodes/dataNode.vue';
  import PageNode from './nodes/pageNode.vue';

  defineOptions({ name: 'NeuralGraphFlow' });

  const pageNeuralStore = usePageNeuralStore();
  const graphStore = useGraphStore();

  // 分层布局：页面 / 容器按类型分列，列内纵向堆叠；数据源统一置于画布上方横向排列
  const TYPE_ORDER: GraphEntityType[] = ['page', 'container'];
  const COLUMN_WIDTH = 300;
  const ROW_HEIGHT = 350;
  // 数据源行位于实体列上方一行
  const DATA_ROW_Y = -ROW_HEIGHT;

  // 当前选中节点 id：数据模型引用边按选中节点的引用链路展示
  const selectedNodeId = ref('');

  // 节点类型 → 渲染组件（Vue Flow 的 NodeComponent 要求完整节点 props，此处只关心 data）
  const nodeTypes: Record<string, any> = {
    page: PageNode,
    container: ContainerNode,
    data: DataNode,
  };

  // 边类型 → 渲染组件：routing 会绕开所有节点走线
  // const edgeTypes: Record<string, any> = {
  //   routing: RoutingEdge,
  // };

  // 已引用节点：作为任意一条边的 target 出现
  const referencedIds = computed(() => new Set(pageNeuralStore.edges.map((edge) => edge.target)));

  // 数据模型引用边（含多层引用），默认不展示
  const dataLinkEdges = computed(() => pageNeuralStore.edges.filter((edge) => edge.dataLink));

  // 选中节点出发沿数据模型引用逐层推导，直到链路终点（不再有数据模型引用）
  const activeDataLinkIds = computed(() => {
    const result = new Set<string>();
    if (!selectedNodeId.value) return result;

    const visited = new Set<string>([selectedNodeId.value]);
    const queue = [selectedNodeId.value];
    while (queue.length) {
      const current = queue.shift() as string;
      for (const edge of dataLinkEdges.value) {
        if (edge.source !== current) continue;
        result.add(edge.id);
        if (visited.has(edge.target)) continue;
        visited.add(edge.target);
        queue.push(edge.target);
      }
    }
    return result;
  });

  const nodes = computed<Node<GraphNodeData>[]>(() => {
    // 每种类型当前已占用的行数
    const rowMap = new Map<GraphEntityType, number>();
    // 数据源行的横向序号
    let dataIndex = 0;

    return pageNeuralStore.nodes.reduce<Node<GraphNodeData>[]>((result, node) => {
      const entity = graphStore.getGraphEntity(node.referId);
      if (!entity) return result;

      let position: { x: number; y: number };
      if (entity.type === 'data') {
        position = { x: dataIndex * COLUMN_WIDTH, y: DATA_ROW_Y };
        dataIndex += 1;
      } else {
        const row = rowMap.get(entity.type) ?? 0;
        rowMap.set(entity.type, row + 1);
        position = { x: TYPE_ORDER.indexOf(entity.type) * COLUMN_WIDTH, y: row * ROW_HEIGHT };
      }

      result.push({
        id: node.nodeId,
        type: entity.type,
        position,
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
    pageNeuralStore.edges
      // 数据模型引用边仅在选中节点的引用链路上展示
      .filter((edge) => !edge.dataLink || activeDataLinkIds.value.has(edge.id))
      .map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        // 自定义正交走线，连接线绕开所有节点
        type: 'routing',
        markerEnd: MarkerType.ArrowClosed,
        // 数据模型引用边使用虚线，并开启流动动画（虚线周期与动画位移一致）
        ...(edge.dataLink ? { style: { strokeDasharray: '6 4' }, animated: true } : {}),
      }))
  );

  /** 选中节点：展示该节点数据模型引用链路 */
  function handleNodeClick({ node }: NodeMouseEvent) {
    selectedNodeId.value = node.id;
  }

  /** 点击空白处取消选中 */
  function handlePaneClick() {
    selectedNodeId.value = '';
  }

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
      @node-click="handleNodeClick"
      @pane-click="handlePaneClick"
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
