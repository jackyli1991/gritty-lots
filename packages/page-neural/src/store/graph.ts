import {
  createChildReferId,
  getChildNodeType,
  getGraphAction,
  getNodeDefinition,
  graphPageNodes,
  isActionChildButtonReferId,
  type GraphChildNode,
} from '@neural/core/graph/actions';
import { buildGraphData } from '@neural/core/graph/buildGraph';
import { createActionModelFunc } from '@neural/core/graph/forms';
import { isDataModelValid } from '@neural/core/utils';
import { generateId } from '@neural/core/utils/uuid';
import {
  containerSubTypeNames,
  containerSubTypes,
  nodeTypeNames,
  nodeTypes,
} from '@neural/data/const';
import { usePageNeuralStore } from '@neural/store';
import type { GraphEntity, GraphEntityType } from '@neural/types';
import type { GraphActionType } from '@neural/types/actions';
import type { ActionButton } from '@neural/types/table';
import { defineStore } from 'pinia';

/**
 * 子节点配置：referId 形如 {子节点类型}:{owner}，owner 为动作节点 nodeId 或容器 id
 * 按 owner 找到动作 / 容器（页面节点）定义，再取 childrenNode 配置中同类子节点
 */
function getChildNodeConfig(referId: string, childType: string): GraphChildNode | undefined {
  const ownerReferId = referId.slice(referId.indexOf(':') + 1);
  const { nodes, containers } = usePageNeuralStore();
  // 动作节点的 owner 是其 nodeId，需换算成动作类型；容器的 owner 即容器 id
  const actionType = nodes.find((item) => item.nodeId === ownerReferId)?.referId ?? ownerReferId;
  const subType = containers.find((item) => item.id === actionType)?.subType;
  const definition = getGraphAction(actionType) ?? (subType ? graphPageNodes[subType] : undefined);
  return definition?.childrenNode?.find((child) => child.type === childType);
}

// 流程图域：流程图显隐、节点展示信息反查与图数据生成；节点 / 边仍存放于主 store
export const useGraphStore = defineStore('page-neural-graph', {
  state: () => ({
    // 流程图是否全屏展示
    graphVisible: false,
    // 当前选中的节点 id（空串表示未选中）
    selectedNodeId: '',
  }),
  getters: {
    // 返回图节点关联实体的展示信息（页面 / 容器 / 数据源）
    getGraphEntity:
      () =>
      (referId: string): GraphEntity | undefined => {
        if (!referId) return undefined;

        // 动作节点：referId 即动作类型（打开抽屉 / 打开弹窗 / 打开确认框）
        const action = getGraphAction(referId);
        if (action) {
          return {
            id: action.type,
            name: action.label,
            type: nodeTypes.action,
            typeLabel: nodeTypeNames.action,
            icon: action.icon,
            theme: action.theme ?? 'emerald',
            subType: action.type,
            description: action.description,
          };
        }

        const { pages, layouts, containers, dataSources } = usePageNeuralStore();

        // 动作节点内的确认 / 取消按钮：由动作节点 / 容器按 childrenNode 配置生成的子节点
        const childType = getChildNodeType(referId);
        if (childType && isActionChildButtonReferId(referId)) {
          const buttonDefinition = getNodeDefinition(nodeTypes.button);
          const childNode = getChildNodeConfig(referId, childType);
          return {
            id: referId,
            name: childNode?.label ?? nodeTypeNames.button,
            type: nodeTypes.button,
            typeLabel: nodeTypeNames.button,
            icon: buttonDefinition?.icon ?? 'Box',
            theme: buttonDefinition?.theme ?? 'emerald',
            subType: childType,
            description: '',
            button: childNode?.button ?? {},
            tips: childNode?.tips,
          };
        }

        // 页面：附带所关联布局的信息（方向 / 面板数量）
        const page = pages.find((item) => item.id === referId);
        if (page) {
          const layout = layouts.find((item) => item.id === page.layoutId);
          const pageDefinition = graphPageNodes[nodeTypes.page];
          const direction = layout
            ? layout.layout === 'horizontal'
              ? '水平布局'
              : '垂直布局'
            : '';
          return {
            id: page.id,
            name: page.name || nodeTypeNames.page,
            type: nodeTypes.page,
            typeLabel: nodeTypeNames.page,
            icon: pageDefinition?.icon ?? 'Box',
            theme: pageDefinition?.theme ?? 'emerald',
            subType: '',
            description: [direction, `${layout?.children?.length ?? 0} 个面板`, page.description]
              .filter(Boolean)
              .join(' · '),
            hasDataModel: (page.props?.dataSourceList?.length ?? 0) > 0,
          };
        }

        // 容器
        const container = containers.find((item) => item.id === referId);
        if (container) {
          // 容器类型名称展示在 typeLabel，subTypeLabel 按类型展示统计信息
          const containerDefinition = graphPageNodes[container.subType];
          const typeLabel =
            containerSubTypeNames[container.subType as keyof typeof containerSubTypeNames] ??
            container.subType;
          let description = '';
          if (container.subType === containerSubTypes.table) {
            const containerModel = container.props?.containerModel ?? {};
            const columnCount = Array.isArray(containerModel.columns)
              ? containerModel.columns.length
              : 0;
            const tableBtnCount = Array.isArray(containerModel.tableBtns)
              ? containerModel.tableBtns.length
              : 0;
            const actionBtnCount = Array.isArray(containerModel.actionBtns)
              ? containerModel.actionBtns.length
              : 0;
            description = `${columnCount} 列 · ${tableBtnCount} 个按钮 · ${actionBtnCount} 个操作按钮`;
          } else if (container.subType === containerSubTypes.tabs) {
            // tabs 容器：统计 tabMaps 中不同的内容引用数量（同一内容被多个 tab 引用时只计一次）
            const tabMaps: { referenceId?: string }[] | undefined =
              container.props?.containerModel?.tabMaps;
            const referenceCount = Array.isArray(tabMaps)
              ? new Set(tabMaps.map((tab) => tab?.referenceId).filter(Boolean)).size
              : 0;
            description = `${referenceCount} 个内容引用`;
          } else if (container.subType === containerSubTypes.form) {
            description = '0个表单项';
          } else if (container.subType === containerSubTypes.normal) {
            description = '普通容器';
          }
          return {
            id: container.id,
            name: container.name || nodeTypeNames.container,
            type: nodeTypes.container,
            typeLabel,
            icon: containerDefinition?.icon ?? 'Box',
            theme: containerDefinition?.theme ?? 'emerald',
            subType: container.subType,
            description,
            hasDataModel: isDataModelValid(container.props?.dataModel),
          };
        }

        // 表格容器内的页面按钮 / 操作按钮
        for (const c of containers) {
          if (c.subType !== containerSubTypes.table) continue;
          const containerModel = c.props?.containerModel ?? {};
          const buttons: ActionButton[] = [
            ...(containerModel.tableBtns ?? []),
            ...(containerModel.actionBtns ?? []),
          ];
          const button = buttons.find((item) => item?.id === referId);
          if (button) {
            const buttonDefinition = getNodeDefinition(nodeTypes.button);
            return {
              id: button.id,
              name: button.content || nodeTypeNames.button,
              type: nodeTypes.button,
              typeLabel: nodeTypeNames.button,
              icon: button.icon ?? buttonDefinition?.icon ?? 'Box',
              theme: buttonDefinition?.theme ?? 'emerald',
              subType: '',
              description: c.name || nodeTypeNames.container,
              button,
            };
          }
        }

        // 数据源
        const dataSource = dataSources.find((item) => item.id === referId);
        if (dataSource?.id) {
          const dataDefinition = getNodeDefinition(nodeTypes.data);
          return {
            id: dataSource.id,
            name: dataSource.name || nodeTypeNames.data,
            type: nodeTypes.data,
            typeLabel: dataSource.type.toUpperCase() || nodeTypeNames.data,
            icon: dataDefinition?.icon ?? 'Box',
            theme: dataDefinition?.theme ?? 'emerald',
            subType: dataSource.type,
            description: dataSource.url || dataSource.json || '',
          };
        }

        return undefined;
      },
    // 节点 id → 大类（type）与小类（subType）映射：大类用于判断节点种类，小类用于句柄配置的类型匹配
    nodeTypesMap(): Map<string, { type: GraphEntityType; subType: string }> {
      const { nodes } = usePageNeuralStore();
      const map = new Map<string, { type: GraphEntityType; subType: string }>();
      for (const node of nodes) {
        const entity = this.getGraphEntity(node.referId);
        if (entity) map.set(node.nodeId, { type: entity.type, subType: entity.subType });
      }
      return map;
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
    // 生成流程图：按四类实体的引用关系重建节点与边，并保留非实体推导出的节点（如动作节点）
    buildGraph() {
      const pageNeuralStore = usePageNeuralStore();
      const previousNodes = pageNeuralStore.nodes;
      const { nodes, edges } = buildGraphData({
        pages: pageNeuralStore.pages,
        layouts: pageNeuralStore.layouts,
        containers: pageNeuralStore.containers,
        dataSources: pageNeuralStore.dataSources,
      });

      // 实体节点由 pages / layouts / containers / dataSources 推导，referId 即实体 id；
      // 其余节点（动作节点等）不参与重建，需原样保留
      const builtReferIds = new Set(nodes.map((node) => node.referId));
      const retainedNodes = previousNodes.filter((node) => !builtReferIds.has(node.referId));

      // 保留节点的 parentNode 指向重建前旧的实体节点 id，需按 referId 映射到重建后的新节点
      const newNodeIdByReferId = new Map(nodes.map((node) => [node.referId, node.nodeId]));
      const retainedNodeIds = new Set(retainedNodes.map((node) => node.nodeId));
      const remappedNodes = retainedNodes.map((node) => {
        if (!node.parentNode) return node;

        // 父节点可能是被保留的节点（id 不变），也可能是重建后的实体节点（按 referId 映射）
        const oldParent = previousNodes.find((item) => item.nodeId === node.parentNode);
        let newParentNodeId: string | undefined;
        if (oldParent) {
          newParentNodeId = retainedNodeIds.has(oldParent.nodeId)
            ? oldParent.nodeId
            : newNodeIdByReferId.get(oldParent.referId);
        }

        // 父节点已不存在时移除嵌套关系，避免悬空引用
        return newParentNodeId
          ? { ...node, parentNode: newParentNodeId }
          : { ...node, parentNode: undefined };
      });

      // 只保留与保留节点相关的边（含保留节点与实体节点之间的连接）
      // 实体节点 id 已重建，边端点需按 referId 映射到新节点 id，否则连线会悬空消失
      const nodeIdMap = new Map<string, string>();
      for (const node of previousNodes) {
        const mappedId = retainedNodeIds.has(node.nodeId)
          ? node.nodeId
          : newNodeIdByReferId.get(node.referId);
        if (mappedId) nodeIdMap.set(node.nodeId, mappedId);
      }

      const retainedEdges = pageNeuralStore.edges.flatMap((edge) => {
        if (!retainedNodeIds.has(edge.source) && !retainedNodeIds.has(edge.target)) return [];
        const source = nodeIdMap.get(edge.source);
        const target = nodeIdMap.get(edge.target);
        if (!source || !target || source === target) return [];
        return [{ ...edge, source, target }];
      });

      pageNeuralStore.nodes = [...nodes, ...remappedNodes];
      pageNeuralStore.edges = [...edges, ...retainedEdges];
    },
    /**
     * 为节点连接动作：追加动作节点（按 childrenNode 配置附带子节点）与连线（随节点 / 边数据一起持久化）
     * @param sourceNodeId 动作连接的来源节点（按钮节点）
     * @param actionType 动作类型
     * @returns 新建动作节点的 nodeId，已存在相同动作时返回 undefined
     */
    addGraphAction(sourceNodeId: string, actionType: GraphActionType) {
      const pageNeuralStore = usePageNeuralStore();
      const sourceNode = pageNeuralStore.nodes.find((item) => item.nodeId === sourceNodeId);
      if (!sourceNode) return undefined;

      // 已连接相同动作时跳过
      const connected = pageNeuralStore.edges.some((edge) => {
        if (edge.source !== sourceNodeId) return false;
        const target = pageNeuralStore.nodes.find((node) => node.nodeId === edge.target);
        return target?.referId === actionType;
      });
      if (connected) return undefined;

      const nodeId = generateId(nodeTypes.node);
      pageNeuralStore.nodes.push({
        nodeId,
        referId: actionType,
        ...(sourceNode.parentNode ? { parentNode: sourceNode.parentNode } : {}),
        data: {
          ...createActionModelFunc[actionType]?.(),
        },
      });
      pageNeuralStore.edges.push({
        id: generateId(nodeTypes.edge),
        source: sourceNodeId,
        target: nodeId,
      });

      // 按动作配置的 childrenNode 生成子节点（如窗口类动作的确认按钮），与动作节点呈父子绑定
      for (const child of getGraphAction(actionType)?.childrenNode ?? []) {
        pageNeuralStore.nodes.push({
          nodeId: generateId(nodeTypes.node),
          referId: createChildReferId(child.type, nodeId),
          parentNode: nodeId,
        });
      }

      return nodeId;
    },
    /**
     * 拖拽建立连接：把两个已有节点之间的结构引用写入连线（随节点 / 边数据一起持久化）
     * @param sourceNodeId 拖拽起点节点 id
     * @param targetNodeId 拖拽落点节点 id
     * @returns 是否新增连线；节点缺失、自身连接或相同连线已存在时返回 false
     */
    connectGraphNodes(sourceNodeId: string, targetNodeId: string): boolean {
      const pageNeuralStore = usePageNeuralStore();
      if (!sourceNodeId || !targetNodeId || sourceNodeId === targetNodeId) return false;
      const nodeIdSet = new Set(pageNeuralStore.nodes.map((node) => node.nodeId));
      if (!nodeIdSet.has(sourceNodeId) || !nodeIdSet.has(targetNodeId)) return false;

      const existed = pageNeuralStore.edges.some(
        (edge) => !edge.dataLink && edge.source === sourceNodeId && edge.target === targetNodeId
      );
      if (existed) return false;

      pageNeuralStore.edges.push({
        id: generateId(nodeTypes.edge),
        source: sourceNodeId,
        target: targetNodeId,
        dragLink: true,
      });
      return true;
    },
    /**
     * 删除一条连线：拖拽生成的引用边由画布上的删除按钮调用
     * @param edgeId 连线 id
     */
    removeGraphEdge(edgeId: string) {
      const pageNeuralStore = usePageNeuralStore();
      pageNeuralStore.edges = pageNeuralStore.edges.filter((edge) => edge.id !== edgeId);
    },
    /**
     * 删除画布节点及其相关连线（含子节点、结构引用连线与数据模型引用连线）
     * @param nodeId 待删除节点的 id
     */
    removeGraphNode(nodeId: string) {
      const pageNeuralStore = usePageNeuralStore();

      // 收集待删除节点：目标节点及其全部子节点（多层嵌套）
      const removedIds = new Set<string>([nodeId]);
      let hasNewChild = true;
      while (hasNewChild) {
        hasNewChild = false;
        for (const node of pageNeuralStore.nodes) {
          if (!node.parentNode || !removedIds.has(node.parentNode)) continue;
          if (removedIds.has(node.nodeId)) continue;
          removedIds.add(node.nodeId);
          hasNewChild = true;
        }
      }

      pageNeuralStore.nodes = pageNeuralStore.nodes.filter((node) => !removedIds.has(node.nodeId));

      // 节点引用的其他节点之间的连线随节点一并删除；端点已不存在的悬空连线同样清理
      const restNodeIds = new Set(pageNeuralStore.nodes.map((node) => node.nodeId));
      pageNeuralStore.edges = pageNeuralStore.edges.filter(
        (edge) =>
          !removedIds.has(edge.source) &&
          !removedIds.has(edge.target) &&
          restNodeIds.has(edge.source) &&
          restNodeIds.has(edge.target)
      );
    },
  },
});

export type GraphStore = ReturnType<typeof useGraphStore>;
