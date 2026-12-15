<script setup lang="ts">
  import { nodeTypes } from '@neural/data/const';
  import { usePageNeuralStore } from '@neural/store';
  import { useGraphStore } from '@neural/store/graph';
  import type { GraphEntity, GraphEntityType, GraphNode, GraphNodeData } from '@neural/types';
  import type { GraphActionType } from '@neural/types/actions';
  import { Background } from '@vue-flow/background';
  import { Controls } from '@vue-flow/controls';
  import {
    MarkerType,
    VueFlow,
    useVueFlow,
    type Connection,
    type Edge,
    type Node,
    type NodeDragEvent,
    type NodeMouseEvent,
  } from '@vue-flow/core';
  import { MiniMap } from '@vue-flow/minimap';
  import { computed, markRaw, nextTick, ref, watch } from 'vue';

  import {
    getChildNodeType,
    getGraphAction,
    graphActionGroups,
    graphActions,
    graphPageNodes,
    isActionAvailableFrom,
    isHandleTypeAllowed,
    type GraphHandles,
  } from './actions';
  import GraphActionsPanel from './actions/panel.vue';
  import {
    ACTION_GAP_Y,
    ACTION_OFFSET_X,
    BUTTON_GAP,
    BUTTON_LEFT,
    BUTTON_TOP,
    COLUMN_WIDTH,
    DATA_ROW_Y,
    ROW_HEIGHT,
    TYPE_ORDER,
    POP_GAP,
    POP_EDGE,
    POP_DEFAULT_SIZE,
  } from './config';
  import DataLinkEdge from './edges/dataLinkEdge.vue';
  import NodeAttrsPopup from './nodeAttrsPopup.vue';
  // import RoutingEdge from './edges/routingEdge.vue';
  import ActionNode from './nodes/actionNode.vue';
  import ButtonNode from './nodes/buttonNode.vue';
  import ContainerNode from './nodes/containerNode.vue';
  import DataNode from './nodes/dataNode.vue';
  import PageNode from './nodes/pageNode.vue';

  defineOptions({ name: 'NeuralGraphFlow' });

  const pageNeuralStore = usePageNeuralStore();
  const graphStore = useGraphStore();

  // 视口控制：新增动作节点后把画布聚焦到该节点
  const { setCenter, findNode } = useVueFlow();

  // 当前选中节点 id：数据模型引用边按选中节点的引用链路展示
  const selectedNodeId = ref('');

  // 节点类型 → 渲染组件（Vue Flow 的 NodeComponent 要求完整节点 props，此处只关心 data）
  // markRaw：Vue Flow 会把 nodeComponents 存入 reactive 状态，避免组件被代理产生警告与性能开销
  const nodeComponents: Record<string, any> = {
    page: markRaw(PageNode),
    container: markRaw(ContainerNode),
    data: markRaw(DataNode),
    button: markRaw(ButtonNode),
    action: markRaw(ActionNode),
  };

  // 边类型 → 渲染组件：数据模型引用边带沿虚线运动的小球
  const edgeTypes: Record<string, any> = {
    dataLink: markRaw(DataLinkEdge),
  };

  // 已引用节点：作为任意一条边的 target 出现
  const referencedIds = computed(() => new Set(pageNeuralStore.edges.map((edge) => edge.target)));

  // 已连接节点：作为任意一条边的起点或终点出现
  const connectedIds = computed(() => {
    const ids = new Set<string>();
    for (const edge of pageNeuralStore.edges) {
      ids.add(edge.source);
      ids.add(edge.target);
    }
    return ids;
  });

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

  // 节点布局只在初始化时计算一次：后续连线变化、节点编辑与拖拽均沿用缓存位置，不再重新布局
  const positionCache = new Map<string, { x: number; y: number }>();
  // 布局游标：仅计算新节点位置时递增
  let dataIndex = 0;
  let containerRow = 0;
  let buttonRow = 0;
  let pageRow = 0;
  let layoutReady = false;

  /** 按类型生成默认位置：数据源置于顶部行，其余类型按各自列向下堆叠 */
  function createPosition(type: GraphEntityType): { x: number; y: number } {
    if (type === nodeTypes.data) {
      const position = { x: dataIndex * COLUMN_WIDTH, y: DATA_ROW_Y };
      dataIndex += 1;
      return position;
    }
    if (type === nodeTypes.container || type === nodeTypes.button) {
      const row = type === nodeTypes.container ? containerRow++ : buttonRow++;
      return { x: TYPE_ORDER.indexOf(type) * COLUMN_WIDTH, y: row * ROW_HEIGHT };
    }
    const position = { x: 0, y: pageRow * ROW_HEIGHT };
    pageRow += 1;
    return position;
  }

  /**
   * 新增节点的兜底位置：布局只在初始化时执行一次，
   * 之后由动作面板新增的动作节点与子按钮按父节点关系补位，避免重叠
   */
  function createPendingPosition(entity: GraphEntity, node: GraphNode): { x: number; y: number } {
    const parent = node.parentNode
      ? pageNeuralStore.nodes.find((item) => item.nodeId === node.parentNode)
      : undefined;
    const parentType = parent ? graphStore.getGraphEntity(parent.referId)?.type : undefined;

    // 动作子按钮（确认 / 取消）：在动作卡片右侧按已定位兄弟顺序纵向排列
    if (parentType === nodeTypes.action) {
      const index = pageNeuralStore.nodes.filter(
        (item) =>
          item.parentNode === node.parentNode &&
          item.nodeId !== node.nodeId &&
          positionCache.has(item.nodeId)
      ).length;
      return { x: BUTTON_LEFT, y: BUTTON_TOP + index * BUTTON_GAP };
    }

    // 动作节点：在发起动作的按钮右侧按已定位兄弟动作顺序纵向排列
    if (entity.type === nodeTypes.action) {
      const sourceId =
        pageNeuralStore.edges.find((edge) => edge.target === node.nodeId)?.source ?? '';
      const sourcePosition = sourceId ? positionCache.get(sourceId) : undefined;
      const index = pageNeuralStore.edges.filter(
        (edge) =>
          edge.source === sourceId && edge.target !== node.nodeId && positionCache.has(edge.target)
      ).length;
      return {
        x: (sourcePosition?.x ?? BUTTON_LEFT) + ACTION_OFFSET_X,
        y: (sourcePosition?.y ?? BUTTON_TOP) + index * ACTION_GAP_Y,
      };
    }

    return createPosition(entity.type);
  }

  /** 初始化布局：数据源置顶横排；页面 / 容器从根节点向右侧逐层排布；按钮嵌套进表格容器 */
  function prepareLayout() {
    if (layoutReady) return;
    layoutReady = true;

    // 节点 id → 实体类型，用于识别引用目标类型
    const typeMap = new Map<string, GraphEntityType>();
    for (const node of pageNeuralStore.nodes) {
      const entity = graphStore.getGraphEntity(node.referId);
      if (entity) typeMap.set(node.nodeId, entity.type);
    }

    // 第一轮：数据源置于画布顶部横向排列
    for (const node of pageNeuralStore.nodes) {
      const entity = graphStore.getGraphEntity(node.referId);
      if (!entity || entity.type !== nodeTypes.data) continue;
      positionCache.set(node.nodeId, createPosition(entity.type));
    }

    // 第二轮：页面 / 容器从根节点出发，每次连接都排在父节点右侧（按引用层级分列），
    // 父节点与其子节点整体纵向居中；数据源与按钮不参与该树形布局
    const structureNodes = pageNeuralStore.nodes.filter((node) => {
      const type = typeMap.get(node.nodeId);
      return type === nodeTypes.page || type === nodeTypes.container;
    });
    const structureIds = new Set(structureNodes.map((node) => node.nodeId));

    // 结构引用：父节点 → 子节点（去重，忽略数据模型引用）
    const childrenMap = new Map<string, string[]>();
    const hasParent = new Set<string>();
    for (const edge of pageNeuralStore.edges) {
      if (edge.dataLink || !structureIds.has(edge.source) || !structureIds.has(edge.target))
        continue;
      const children = childrenMap.get(edge.source) ?? [];
      if (!children.includes(edge.target)) children.push(edge.target);
      childrenMap.set(edge.source, children);
      hasParent.add(edge.target);
    }

    // 深度优先确定层级与父子关系（同一节点只归属第一个父节点）
    const depthMap = new Map<string, number>();
    const parentOf = new Map<string, string>();
    const treeChildren = new Map<string, string[]>();
    const walk = (nodeId: string, depth: number) => {
      if (depthMap.has(nodeId)) return;
      depthMap.set(nodeId, depth);
      for (const childId of childrenMap.get(nodeId) ?? []) {
        if (depthMap.has(childId)) continue;
        const children = treeChildren.get(nodeId) ?? [];
        children.push(childId);
        treeChildren.set(nodeId, children);
        parentOf.set(childId, nodeId);
        walk(childId, depth + 1);
      }
    };

    const roots = structureNodes.filter((node) => !hasParent.has(node.nodeId));
    for (const root of roots.length ? roots : structureNodes) walk(root.nodeId, 0);

    // 未被根覆盖的节点（环 / 断开）挂在最右侧一列
    const maxDepth = depthMap.size ? Math.max(...depthMap.values()) : 0;
    for (const node of structureNodes) {
      if (!depthMap.has(node.nodeId)) walk(node.nodeId, maxDepth);
    }

    // 容器内嵌套的按钮数量：叶节点行距需容纳分组框高度，避免相邻容器重叠
    const buttonCountMap = new Map<string, number>();
    for (const node of pageNeuralStore.nodes) {
      if (!node.parentNode) continue;
      if (graphStore.getGraphEntity(node.referId)?.type !== nodeTypes.button) continue;
      buttonCountMap.set(node.parentNode, (buttonCountMap.get(node.parentNode) ?? 0) + 1);
    }

    // 叶节点依次占用行高，父节点取子节点纵坐标范围的中点
    let leafCursorY = 0;
    const layoutNode = (nodeId: string): number => {
      const cached = positionCache.get(nodeId);
      if (cached) return cached.y;

      const depth = depthMap.get(nodeId) ?? 0;
      const children = treeChildren.get(nodeId) ?? [];
      if (!children.length) {
        const y = leafCursorY;
        // 分组框高度：按钮按 36px 行距排列，另加边框留白；普通节点沿用默认行高
        const buttonCount = buttonCountMap.get(nodeId) ?? 0;
        leafCursorY += Math.max(ROW_HEIGHT, buttonCount * 36 + 24);
        positionCache.set(nodeId, { x: depth * COLUMN_WIDTH, y });
        return y;
      }
      const childYs = children.map(layoutNode);
      const y = (Math.min(...childYs) + Math.max(...childYs)) / 2;
      positionCache.set(nodeId, { x: depth * COLUMN_WIDTH, y });
      return y;
    };
    for (const node of structureNodes) {
      if (!parentOf.has(node.nodeId)) layoutNode(node.nodeId);
    }
    for (const node of structureNodes) layoutNode(node.nodeId);

    // 第三轮：按钮嵌套在所属表格容器内，按兄弟顺序纵向排列（坐标为相对父节点）；
    // 动作节点内的确认按钮固定在动作节点右侧
    const buttonIndexMap = new Map<string, number>();
    for (const node of pageNeuralStore.nodes) {
      const entity = graphStore.getGraphEntity(node.referId);
      if (!entity || entity.type !== nodeTypes.button) continue;
      if (!node.parentNode) {
        positionCache.set(node.nodeId, createPosition(entity.type));
        continue;
      }
      if (typeMap.get(node.parentNode) === nodeTypes.action) {
        // 动作节点的确认 / 取消子按钮在卡片右侧纵向排列
        const index = buttonIndexMap.get(node.parentNode) ?? 0;
        buttonIndexMap.set(node.parentNode, index + 1);
        positionCache.set(node.nodeId, {
          x: BUTTON_LEFT,
          y: BUTTON_TOP + index * BUTTON_GAP,
        });
        continue;
      }
      const index = buttonIndexMap.get(node.parentNode) ?? 0;
      buttonIndexMap.set(node.parentNode, index + 1);
      positionCache.set(node.nodeId, {
        x: BUTTON_LEFT,
        y: BUTTON_TOP + index * BUTTON_GAP,
      });
    }

    // 第四轮：动作节点显示在所属按钮节点右侧，多个动作按连接顺序向下错开
    const actionIndexMap = new Map<string, number>();
    for (const node of pageNeuralStore.nodes) {
      const entity = graphStore.getGraphEntity(node.referId);
      if (!entity || entity.type !== nodeTypes.action) continue;
      const sourceEdge = pageNeuralStore.edges.find((edge) => edge.target === node.nodeId);
      const sourceId = sourceEdge?.source ?? '';
      const sourcePosition = sourceId ? positionCache.get(sourceId) : undefined;
      const index = actionIndexMap.get(sourceId) ?? 0;
      actionIndexMap.set(sourceId, index + 1);
      positionCache.set(node.nodeId, {
        x: (sourcePosition?.x ?? BUTTON_LEFT) + ACTION_OFFSET_X,
        y: (sourcePosition?.y ?? BUTTON_TOP) + index * ACTION_GAP_Y,
      });
    }
  }

  const nodes = computed<Node<GraphNodeData>[]>(() => {
    prepareLayout();

    return pageNeuralStore.nodes.reduce<Node<GraphNodeData>[]>((result, node) => {
      const entity = graphStore.getGraphEntity(node.referId);
      if (!entity) return result;

      // 位置仅在首次计算时写入缓存，后续变化直接复用
      let position = positionCache.get(node.nodeId);
      if (!position) {
        position = createPendingPosition(entity, node);
        positionCache.set(node.nodeId, position);
      }

      result.push({
        id: node.nodeId,
        type: entity.type,
        // 传入副本：避免 flow 内部改写位置对象时污染布局缓存
        position: { ...position },
        ...(node.parentNode ? { parentNode: node.parentNode } : {}),
        // 表格容器的按钮嵌套在内：限制拖拽范围，不能拖出容器；
        // 动作节点的子按钮（确认 / 取消）由布局控制位置，不做边界钳制，否则父节点未测量时会被挤到同一点
        ...(entity.type === nodeTypes.button &&
        node.parentNode &&
        entityTypeMap.value.get(node.parentNode) === nodeTypes.container
          ? { extent: 'parent' as const }
          : {}),
        data: {
          nodeId: node.nodeId,
          referId: node.referId,
          referenced: referencedIds.value.has(node.nodeId),
          connected: connectedIds.value.has(node.nodeId),
          selected: node.nodeId === selectedNodeId.value,
        },
      });
      return result;
    }, []);
  });

  // 普通连接线使用 zinc 色（PrimeVue 设计令牌），数据模型引用边使用与数据源节点一致的 rose 主题色
  const EDGE_STROKE = 'var(--p-zinc-400)';
  const EDGE_MARKER_COLOR = 'var(--p-zinc-500)';
  const DATA_LINK_STROKE = 'var(--p-rose-400)';
  const DATA_LINK_MARKER_COLOR = 'var(--p-rose-500)';

  // 结构引用边走左右 side handle；数据模型引用边走节点上方 handle，终点为数据源时从下方接入
  const STRUCTURAL_SOURCE_HANDLE = 'structural-source';
  const STRUCTURAL_TARGET_HANDLE = 'structural-target';
  const DATA_LINK_SOURCE_HANDLE = 'data-link-source';
  const DATA_LINK_TARGET_HANDLE = 'data-link-target';
  const DATA_LINK_BOTTOM_HANDLE = 'data-link-target-bottom';

  /** 句柄 id → 句柄方向，用于按方向读取配置 */
  function getHandleSide(handleId?: string | null): keyof GraphHandles | undefined {
    if (!handleId) return undefined;
    if (handleId === STRUCTURAL_SOURCE_HANDLE) return 'right';
    if (handleId === STRUCTURAL_TARGET_HANDLE) return 'left';
    if (handleId === DATA_LINK_SOURCE_HANDLE || handleId === DATA_LINK_TARGET_HANDLE) return 'top';
    if (handleId === DATA_LINK_BOTTOM_HANDLE) return 'bottom';
    return undefined;
  }

  /** 依据节点 id 读取句柄配置：动作 / 页面 / 容器取自节点配置，其余节点不限制 */
  function getNodeHandles(nodeId?: string | null): GraphHandles | undefined {
    const node = pageNeuralStore.nodes.find((item) => item.nodeId === nodeId);
    if (!node) return undefined;
    const action = getGraphAction(node.referId);
    if (action) return action.handles;
    const entity = graphStore.getGraphEntity(node.referId);
    if (entity?.type === nodeTypes.page) return graphPageNodes[nodeTypes.page]?.handles;
    if (entity?.type === nodeTypes.container) return graphPageNodes[entity.subType ?? '']?.handles;
    return undefined;
  }

  /** 连接校验：源句柄允许目标类型、目标句柄允许源类型时才允许建立连接 */
  function isValidConnection(connection: Connection): boolean {
    const sourceKind = connection.source ? nodeKindMap.value.get(connection.source) : undefined;
    const targetKind = connection.target ? nodeKindMap.value.get(connection.target) : undefined;
    const sourceSide = getHandleSide(connection.sourceHandle) ?? 'right';
    const targetSide = getHandleSide(connection.targetHandle) ?? 'left';
    return (
      isHandleTypeAllowed(getNodeHandles(connection.source)?.[sourceSide], targetKind) &&
      isHandleTypeAllowed(getNodeHandles(connection.target)?.[targetSide], sourceKind)
    );
  }

  // 节点 id → 实体类型：用于判断数据模型引用边的终点是否为数据源
  const entityTypeMap = computed(() => {
    const map = new Map<string, GraphEntityType>();
    for (const node of pageNeuralStore.nodes) {
      const entity = graphStore.getGraphEntity(node.referId);
      if (entity) map.set(node.nodeId, entity.type);
    }
    return map;
  });

  /** 解析节点种类：子节点取 referId 类型前缀，动作节点取动作类型，容器取子类型，其余取实体类型 */
  function resolveNodeKind(
    entity: GraphEntity,
    referId: string
  ): GraphEntityType | GraphActionType {
    const childType = getChildNodeType(referId);
    if (childType) return childType as GraphEntityType;
    if (entity.type === nodeTypes.action) return entity.id as GraphActionType;
    if (entity.type === nodeTypes.container)
      return (entity.subType ?? nodeTypes.container) as GraphEntityType;
    return entity.type as GraphEntityType;
  }

  // 节点 id → 节点种类：用于句柄配置的类型匹配
  const nodeKindMap = computed(() => {
    const map = new Map<string, GraphEntityType | GraphActionType>();
    for (const node of pageNeuralStore.nodes) {
      const entity = graphStore.getGraphEntity(node.referId);
      if (entity) map.set(node.nodeId, resolveNodeKind(entity, node.referId));
    }
    return map;
  });

  // 当前选中节点的种类
  const selectedNodeKind = computed(() =>
    selectedNodeId.value ? nodeKindMap.value.get(selectedNodeId.value) : undefined
  );

  // 当前选中节点可追加的动作：按动作左句柄配置过滤
  const availableActions = computed(() =>
    selectedNodeKind.value
      ? graphActions.filter((action) => isActionAvailableFrom(action, selectedNodeKind.value))
      : []
  );

  // 仅按钮 / 确认按钮 / 取消按钮节点可追加动作
  const canAddAction = computed(
    () =>
      selectedNodeKind.value === nodeTypes.button ||
      selectedNodeKind.value === nodeTypes.confirmButton ||
      selectedNodeKind.value === nodeTypes.cancelButton
  );

  /** 动作节点所属分类名称：用于按钮 → 动作连线上的标签 */
  function getActionGroupLabel(nodeId: string): string | undefined {
    const node = pageNeuralStore.nodes.find((item) => item.nodeId === nodeId);
    const group = getGraphAction(node?.referId)?.group;
    return graphActionGroups.find((item) => item.type === group)?.label;
  }

  // 选中可追加动作的节点时在节点右侧弹出可选动作小窗
  const actionsPanelVisible = computed({
    get: () => canAddAction.value && availableActions.value.length > 0,
    set: (visible: boolean) => {
      if (!visible) selectedNodeId.value = '';
    },
  });

  // 选中节点对应的实体与运行状态：供画布右侧悬浮的节点属性弹窗使用
  const selectedEntity = computed<GraphEntity | undefined>(() => {
    const node = pageNeuralStore.nodes.find((item) => item.nodeId === selectedNodeId.value);
    return node ? graphStore.getGraphEntity(node.referId) : undefined;
  });

  // 节点属性编辑弹窗：仅动作节点展示（其余节点无可编辑配置）
  const attrsPopupVisible = computed({
    get: () => selectedEntity.value?.type === nodeTypes.action,
    set: (visible: boolean) => {
      if (!visible) selectedNodeId.value = '';
    },
  });

  // 小窗在画布容器内的定位（相对坐标），由节点 DOMRect 推导，平移 / 缩放 / 拖拽时实时跟随
  const wrapperRef = ref<HTMLElement | null>(null);
  const panelRef = ref<InstanceType<typeof GraphActionsPanel> | null>(null);
  const actionsPanelPos = ref({ left: 0, top: 0 });

  /** 依据选中按钮节点的屏幕位置计算小窗坐标：默认在节点右侧，右侧空间不足时翻到左侧 */
  function updateActionsPanelPosition() {
    const id = selectedNodeId.value;
    const wrap = wrapperRef.value;
    if (!id || !wrap || !canAddAction.value) return;

    const nodeEl = wrap.querySelector<HTMLElement>(`.vue-flow__node[data-id="${id}"]`);
    if (!nodeEl) return;

    const nodeRect = nodeEl.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();
    const size = panelRef.value?.getSize() ?? POP_DEFAULT_SIZE;

    let left = nodeRect.right - wrapRect.left + POP_GAP;
    if (left + size.width > wrapRect.width - POP_EDGE) {
      left = nodeRect.left - wrapRect.left - size.width - POP_GAP;
    }
    left = Math.min(
      Math.max(left, POP_EDGE),
      Math.max(POP_EDGE, wrapRect.width - size.width - POP_EDGE)
    );

    let top = nodeRect.top - wrapRect.top;
    top = Math.min(
      Math.max(top, POP_EDGE),
      Math.max(POP_EDGE, wrapRect.height - size.height - POP_EDGE)
    );

    actionsPanelPos.value = { left, top };
  }

  // 小窗首次渲染后用真实尺寸再校正一次（处理右侧贴边翻转）
  watch(actionsPanelVisible, (visible) => {
    if (visible) nextTick(updateActionsPanelPosition);
  });

  /** 点击可选动作：在选中按钮上追加动作节点与连线，关闭弹窗并聚焦选中新节点 */
  function handleActionSelect(actionType: GraphActionType) {
    const sourceId = selectedNodeId.value;
    if (!sourceId) return;

    // 动作左句柄不允许当前节点类型时不建立连接
    if (!isActionAvailableFrom(getGraphAction(actionType), selectedNodeKind.value)) return;

    const nodeId = graphStore.addGraphAction(sourceId, actionType);
    if (!nodeId) return;

    // 新动作节点紧跟在已连接动作之后，避免重叠
    const actionCount = pageNeuralStore.edges.filter(
      (edge) => edge.source === sourceId && entityTypeMap.value.get(edge.target) === 'action'
    ).length;
    const sourcePosition = positionCache.get(sourceId);
    positionCache.set(nodeId, {
      x: (sourcePosition?.x ?? BUTTON_LEFT) + ACTION_OFFSET_X,
      y: (sourcePosition?.y ?? BUTTON_TOP) + Math.max(actionCount - 1, 0) * ACTION_GAP_Y,
    });

    // 动作节点内自动生成的确认 / 取消子按钮：位置相对父节点，在动作节点右侧按顺序纵向排列
    let childIndex = 0;
    for (const child of pageNeuralStore.nodes) {
      if (child.parentNode !== nodeId) continue;
      positionCache.set(child.nodeId, {
        x: BUTTON_LEFT,
        y: BUTTON_TOP + childIndex * BUTTON_GAP,
      });
      childIndex += 1;
    }

    // 选中新动作节点：弹窗可见性绑定按钮选中态，切换选中即关闭弹窗
    selectedNodeId.value = nodeId;
    centerOnNode(nodeId);
  }

  /** 将画布视口平移 / 缩放到指定节点中心（等待节点完成测量） */
  function centerOnNode(nodeId: string) {
    let tries = 0;
    const tryCenter = () => {
      const node = findNode(nodeId);
      const measured = !!node && node.dimensions.width > 0 && node.dimensions.height > 0;
      if (measured || tries > 20) {
        const pos = node?.computedPosition;
        if (pos) {
          const w = node?.dimensions.width ?? 0;
          const h = node?.dimensions.height ?? 0;
          setCenter(pos.x + w / 2, pos.y + h / 2, { zoom: 1, duration: 400 });
        }
        return;
      }
      tries += 1;
      requestAnimationFrame(tryCenter);
    };
    tryCenter();
  }

  const edges = computed<Edge[]>(() =>
    pageNeuralStore.edges
      // 数据模型引用边仅在选中节点的引用链路上展示
      .filter((edge) => !edge.dataLink || activeDataLinkIds.value.has(edge.id))
      .map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: edge.dataLink ? 'dataLink' : 'default',
        data: edge.dataLink ? { mode: edge.mode } : undefined,
        sourceHandle: edge.dataLink ? DATA_LINK_SOURCE_HANDLE : STRUCTURAL_SOURCE_HANDLE,
        targetHandle: edge.dataLink
          ? entityTypeMap.value.get(edge.target) === nodeTypes.data
            ? DATA_LINK_BOTTOM_HANDLE
            : DATA_LINK_TARGET_HANDLE
          : STRUCTURAL_TARGET_HANDLE,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: edge.dataLink ? DATA_LINK_MARKER_COLOR : EDGE_MARKER_COLOR,
        },
        style: {
          stroke: edge.dataLink ? DATA_LINK_STROKE : EDGE_STROKE,
          ...(edge.dataLink ? { strokeDasharray: '6 4' } : {}),
        },
        ...(edge.dataLink
          ? { animated: true }
          : {
              // 结构引用边文字：页面 → 容器为面板关系，容器 → 页面 / 容器为引用关系，
              // 按钮 → 动作显示动作所属分类名称
              label:
                entityTypeMap.value.get(edge.target) === nodeTypes.action
                  ? getActionGroupLabel(edge.target)
                  : entityTypeMap.value.get(edge.source) === nodeTypes.page &&
                      entityTypeMap.value.get(edge.target) === nodeTypes.container
                    ? '面板'
                    : '引用',
              labelStyle: {
                fill: 'var(--p-text-muted-color)',
                fontSize: '10px',
              },
              labelBgStyle: {
                fill: 'var(--p-content-background)',
                fillOpacity: 1,
              },
              labelBgPadding: [4, 2] as [number, number],
              labelBgBorderRadius: 4,
            }),
      }))
  );

  /** 选中节点：展示该节点数据模型引用链路；按钮节点顺带在其右侧弹出可选动作小窗 */
  function handleNodeClick({ node }: NodeMouseEvent) {
    selectedNodeId.value = node.id;
    console.log(selectedEntity.value, nodeKindMap.value.get(node.id));
    updateActionsPanelPosition();
    centerOnNode(node.id);
  }

  /** 点击空白处取消选中 */
  function handlePaneClick() {
    selectedNodeId.value = '';
  }

  /** 拖拽结束：同步位置缓存，避免后续节点列表重算时位置回弹；并让动作小窗落到最终位置 */
  function handleNodeDragStop({ node }: NodeDragEvent) {
    positionCache.set(node.id, { ...node.position });
    updateActionsPanelPosition();
  }

  // 进入流程图时按当前实体引用关系重建节点与边；同步执行，保证首帧即可自适应视图
  graphStore.buildGraph();
</script>

<template>
  <div ref="wrapperRef" class="absolute inset-0 z-40 h-full w-full bg-white dark:bg-gray-950">
    <VueFlow
      :nodes="nodes"
      :edges="edges"
      :node-types="nodeComponents"
      :edge-types="edgeTypes"
      :is-valid-connection="isValidConnection"
      :delete-key-code="null"
      fit-view-on-init
      :min-zoom="0.2"
      :max-zoom="2"
      @node-click="handleNodeClick"
      @node-drag="updateActionsPanelPosition"
      @node-drag-stop="handleNodeDragStop"
      @move="updateActionsPanelPosition"
      @pane-click="handlePaneClick"
    >
      <Background />
      <Controls />
      <MiniMap />
    </VueFlow>

    <!-- 选中按钮节点后在其右侧弹出的可选动作小窗 -->
    <GraphActionsPanel
      ref="panelRef"
      v-model:visible="actionsPanelVisible"
      :position="actionsPanelPos"
      :source-kind="selectedNodeKind"
      @add="handleActionSelect"
    />

    <!-- 点击任意节点后，在画布右侧悬浮展示该节点的属性 -->
    <NodeAttrsPopup
      v-model:visible="attrsPopupVisible"
      :entity="selectedEntity"
      :node-id="selectedNodeId"
    />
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
