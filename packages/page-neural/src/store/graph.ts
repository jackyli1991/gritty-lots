import { buildGraphData } from '@neural/core/graph/buildGraph';
import { containerSubTypeNames, nodeTypeNames } from '@neural/data/const';
import { usePageNeuralStore } from '@neural/store';
import type { GraphEntity } from '@neural/types';
import { defineStore } from 'pinia';

// 流程图域：流程图显隐、节点展示信息反查与图数据生成；节点 / 边仍存放于主 store
export const useGraphStore = defineStore('page-neural-graph', {
  state: () => ({
    // 流程图是否全屏展示
    graphVisible: false,
  }),
  getters: {
    // 返回图节点关联实体的展示信息（页面 / 容器 / 数据源）
    getGraphEntity:
      () =>
      (referId: string): GraphEntity | undefined => {
        if (!referId) return undefined;
        const { pages, layouts, containers, dataSources } = usePageNeuralStore();

        // 页面：附带所关联布局的信息（方向 / 面板数量）
        const page = pages.find((item) => item.id === referId);
        if (page) {
          const layout = layouts.find((item) => item.id === page.layoutId);
          return {
            id: page.id,
            name: page.name || nodeTypeNames.page,
            type: 'page',
            typeLabel: nodeTypeNames.page,
            subTypeLabel: layout ? (layout.layout === 'horizontal' ? '水平布局' : '垂直布局') : '',
            description: [layout ? `${layout.children.length} 个面板` : '', page.description]
              .filter(Boolean)
              .join(' · '),
          };
        }

        // 容器
        const container = containers.find((item) => item.id === referId);
        if (container) {
          return {
            id: container.id,
            name: container.name || nodeTypeNames.container,
            type: 'container',
            typeLabel: nodeTypeNames.container,
            subTypeLabel:
              containerSubTypeNames[container.subType as keyof typeof containerSubTypeNames] ??
              container.subType,
            description: container.children.length ? `${container.children.length} 个子容器` : '',
          };
        }

        // 数据源
        const dataSource = dataSources.find((item) => item.id === referId);
        if (dataSource?.id) {
          return {
            id: dataSource.id,
            name: dataSource.name || nodeTypeNames.data,
            type: 'data',
            typeLabel: nodeTypeNames.data,
            subTypeLabel: dataSource.type.toUpperCase(),
            description: dataSource.url || dataSource.json || '',
          };
        }

        return undefined;
      },
  },
  actions: {
    // 设置流程图显隐
    setGraphVisible(visible: boolean) {
      this.graphVisible = visible;
    },
    // 切换流程图显隐
    toggleGraphVisible() {
      this.graphVisible = !this.graphVisible;
    },
    // 生成流程图：按四类实体的引用关系重建节点与边
    buildGraph() {
      const pageNeuralStore = usePageNeuralStore();
      const { nodes, edges } = buildGraphData({
        pages: pageNeuralStore.pages,
        layouts: pageNeuralStore.layouts,
        containers: pageNeuralStore.containers,
        dataSources: pageNeuralStore.dataSources,
      });
      pageNeuralStore.nodes = nodes;
      pageNeuralStore.edges = edges;
    },
  },
});

export type GraphStore = ReturnType<typeof useGraphStore>;
