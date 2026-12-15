<script setup lang="ts">
  import {
    graphlib,
    layout as dagreLayout,
    type EdgeLabel,
    type GraphLabel,
    type NodeLabel,
  } from '@dagrejs/dagre';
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
    BUTTON_GAP,
    BUTTON_LEFT,
    BUTTON_TOP,
    CARD_HEIGHT,
    CARD_WIDTH,
    COLUMN_WIDTH,
    DATA_ROW_Y,
    NODE_SEP,
    RANK_SEP,
    SHELL_WIDTH,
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

  // 节点位置缓存：初始化时按布局写入；新增 / 删除节点后重新排布，手动拖拽过的节点保留位置
  const positionCache = new Map<string, { x: number; y: number }>();
  // 用户手动拖拽过的节点：重新排布时保留其位置
  const draggedNodeIds = new Set<string>();
  let layoutReady = false;

  /** 是否参与 dagre 布局：数据源单独置顶，按钮嵌套在父节点内 */
  function isLayoutNode(node: GraphNode): boolean {
    const type = graphStore.getGraphEntity(node.referId)?.type;
    return !!type && type !== nodeTypes.data && type !== nodeTypes.button;
  }

  /** 嵌套子节点数量：决定分组框尺寸（容器按钮 / 动作子按钮） */
  function countChildren(nodeId: string): number {
    return pageNeuralStore.nodes.filter((node) => node.parentNode === nodeId).length;
  }

  /** 节点尺寸估算：与节点组件渲染尺寸保持一致，dagre 据此保证节点之间不重叠 */
  function measureNode(node: GraphNode): { width: number; height: number } {
    if (graphStore.getGraphEntity(node.referId)?.type === nodeTypes.button) {
      return { width: 96, height: 32 };
    }
    const childCount = countChildren(node.nodeId);
    if (!childCount) return { width: CARD_WIDTH, height: CARD_HEIGHT };
    return {
      width: SHELL_WIDTH,
      height: Math.max(CARD_HEIGHT, BUTTON_TOP + childCount * BUTTON_GAP),
    };
  }

  /** 布局归属节点：按钮映射到所属父节点，数据源与未知节点不参与布局 */
  function getLayoutOwner(nodeId: string): string | undefined {
    const node = pageNeuralStore.nodes.find((item) => item.nodeId === nodeId);
    if (!node) return undefined;
    if (isLayoutNode(node)) return node.nodeId;
    if (graphStore.getGraphEntity(node.referId)?.type !== nodeTypes.button) return undefined;
    const parent = node.parentNode
      ? pageNeuralStore.nodes.find((item) => item.nodeId === node.parentNode)
      : undefined;
    return parent && isLayoutNode(parent) ? parent.nodeId : undefined;
  }

  /** 节点的布局父节点：取入边来源的归属节点，新增节点据此找到同一父节点下的兄弟 */
  function getLayoutParentId(nodeId: string): string | undefined {
    const edge = pageNeuralStore.edges.find((item) => !item.dataLink && item.target === nodeId);
    return edge ? getLayoutOwner(edge.source) : undefined;
  }

  /**
   * 计算全部节点的绝对坐标：
   * 数据源置于画布顶部横排；页面 / 容器 / 动作交由 dagre 分层排布（同层同列）；
   * 同层内的纵向顺序按父节点分组，保证同一父节点的子节点相邻、不被其他父节点的子节点隔开；
   * 按钮节点嵌套在父节点内，按兄弟顺序纵向排列
   */
  function computeLayout(): Map<string, { x: number; y: number }> {
    const positions = new Map<string, { x: number; y: number }>();
    const nodeById = new Map(pageNeuralStore.nodes.map((node) => [node.nodeId, node]));
    const layoutNodes = pageNeuralStore.nodes.filter(isLayoutNode);

    // 数据源：顶部横排，不参与 dagre 布局
    let dataIndex = 0;
    for (const node of pageNeuralStore.nodes) {
      if (graphStore.getGraphEntity(node.referId)?.type !== nodeTypes.data) continue;
      positions.set(node.nodeId, { x: dataIndex * COLUMN_WIDTH, y: DATA_ROW_Y });
      dataIndex += 1;
    }

    // dagre 图：连线决定层级，按钮归入所属父节点（容器 / 动作），数据源不参与
    const graph = new graphlib.Graph<GraphLabel, NodeLabel, EdgeLabel>();
    graph.setGraph({ rankdir: 'LR', nodesep: NODE_SEP, ranksep: RANK_SEP });
    graph.setDefaultEdgeLabel(() => ({}));

    for (const node of layoutNodes) graph.setNode(node.nodeId, measureNode(node));

    // 结构引用边决定 dagre 的层级：按钮 → 动作的连线在分组框层级生效
    const layoutEdges: [string, string][] = [];
    const edgeKeys = new Set<string>();
    for (const edge of pageNeuralStore.edges) {
      if (edge.dataLink) continue;
      const source = getLayoutOwner(edge.source);
      const target = getLayoutOwner(edge.target);
      if (!source || !target || source === target) continue;
      const key = `${source}=>${target}`;
      if (edgeKeys.has(key)) continue;
      edgeKeys.add(key);
      layoutEdges.push([source, target]);
      graph.setEdge(source, target);
    }

    dagreLayout(graph);

    // dagre 只取层级与列坐标：纵向顺序改由父节点 / 按钮分组决定，避免同一父节点的子节点被拆散
    const rankMap = new Map<string, number>();
    const columnXMap = new Map<string, number>();
    for (const node of layoutNodes) {
      const label = graph.node(node.nodeId);
      if (!label) continue;
      rankMap.set(node.nodeId, label.rank ?? 0);
      columnXMap.set(node.nodeId, (label.x ?? 0) - label.width / 2);
    }

    /** 节点自身高度：父节点区块至少容纳自身 */
    const getOwnHeight = (nodeId: string): number => {
      const node = nodeById.get(nodeId);
      return node ? measureNode(node).height : CARD_HEIGHT;
    };

    // 主父节点：取层级最靠后（最接近子节点）的来源节点，作为同组排列的依据
    const parentOf = new Map<string, string>();
    for (const [source, target] of layoutEdges) {
      const sourceRank = rankMap.get(source) ?? 0;
      if (sourceRank >= (rankMap.get(target) ?? 0)) continue;
      const current = parentOf.get(target);
      if (!current || (rankMap.get(current) ?? 0) < sourceRank) parentOf.set(target, source);
    }

    // 直接来源：动作节点的来源是其按钮，同一按钮下的动作归为同一组，排列时相邻
    const anchorOf = new Map<string, string>();
    for (const edge of pageNeuralStore.edges) {
      if (edge.dataLink) continue;
      const target = getLayoutOwner(edge.target);
      if (!target || anchorOf.has(target)) continue;
      anchorOf.set(target, edge.source);
    }

    // 组次序：按钮按其在父节点内的先后登记，结构子节点按父节点自身登记
    const anchorOrder = new Map<string, number>();
    const storeOrder = new Map(pageNeuralStore.nodes.map((node, index) => [node.nodeId, index]));
    let anchorCursor = 0;
    for (const node of pageNeuralStore.nodes) {
      const owner = getLayoutOwner(node.nodeId);
      if (!owner) continue;
      const key = `${owner}=>${node.nodeId}`;
      if (anchorOrder.has(key)) continue;
      anchorOrder.set(key, anchorCursor++);
    }

    // 逐列确定顺序：父节点 → 直接来源（同一按钮）→ 添加顺序，保证同组子节点连续排列
    const rankNodes = new Map<number, string[]>();
    for (const node of layoutNodes) {
      const rank = rankMap.get(node.nodeId) ?? 0;
      const nodes = rankNodes.get(rank) ?? [];
      nodes.push(node.nodeId);
      rankNodes.set(rank, nodes);
    }

    /** 列内排序键：所属父节点的次序 → 直接来源分组次序 → 节点添加次序 */
    const getOrderKey = (nodeId: string): [number, number, number] => {
      const parent = parentOf.get(nodeId) ?? '';
      const anchor = anchorOf.get(nodeId) ?? nodeId;
      return [
        orderIndex.get(parent) ?? Number.MAX_SAFE_INTEGER,
        anchorOrder.get(`${parent}=>${anchor}`) ?? Number.MAX_SAFE_INTEGER,
        storeOrder.get(nodeId) ?? Number.MAX_SAFE_INTEGER,
      ];
    };

    const orderIndex = new Map<string, number>();
    // 按列递增的节点顺序：同一父节点、同一按钮下的子节点连续排列
    const orderedIds: string[] = [];
    let orderCursor = 0;
    const maxRank = Math.max(0, ...rankNodes.keys());
    for (let rank = 0; rank <= maxRank; rank += 1) {
      const nodes = rankNodes.get(rank) ?? [];
      nodes.sort((a, b) => {
        const keyA = getOrderKey(a);
        const keyB = getOrderKey(b);
        return keyA[0] - keyB[0] || keyA[1] - keyB[1] || keyA[2] - keyB[2];
      });
      for (const nodeId of nodes) {
        orderIndex.set(nodeId, orderCursor++);
        orderedIds.push(nodeId);
      }
    }

    // 父节点 → 子节点：按上面的顺序串联，子节点在父节点区块内依次向下堆叠
    const childrenMap = new Map<string, string[]>();
    for (const nodeId of orderIndex.keys()) {
      const parent = parentOf.get(nodeId);
      if (!parent) continue;
      const children = childrenMap.get(parent) ?? [];
      children.push(nodeId);
      childrenMap.set(parent, children);
    }
    for (const children of childrenMap.values()) {
      children.sort((a, b) => (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0));
    }

    // 自底向上计算子树占用的高度：父节点区块需容纳全部子节点
    const blockHeight = new Map<string, number>();
    const getBlockHeight = (nodeId: string): number => {
      const cached = blockHeight.get(nodeId);
      if (cached !== undefined) return cached;

      const ownHeight = getOwnHeight(nodeId);
      const children = childrenMap.get(nodeId) ?? [];
      let total = ownHeight;
      if (children.length) {
        const childrenHeight =
          children.reduce((sum, childId) => sum + getBlockHeight(childId), 0) +
          NODE_SEP * (children.length - 1);
        total = Math.max(ownHeight, childrenHeight);
      }
      blockHeight.set(nodeId, total);
      return total;
    };

    // 自顶向下写入纵向坐标：子节点区块依次向下堆叠，父节点中心对齐全部子节点的整体中心
    const placeBlock = (nodeId: string, top: number) => {
      const ownHeight = getOwnHeight(nodeId);
      const block = getBlockHeight(nodeId);
      const x = columnXMap.get(nodeId) ?? 0;
      positions.set(nodeId, { x, y: top + (block - ownHeight) / 2 });

      const children = childrenMap.get(nodeId) ?? [];
      if (!children.length) return;
      const childrenHeight =
        children.reduce((sum, childId) => sum + getBlockHeight(childId), 0) +
        NODE_SEP * (children.length - 1);
      let cursor = top + (block - childrenHeight) / 2;
      for (const childId of children) {
        placeBlock(childId, cursor);
        cursor += getBlockHeight(childId) + NODE_SEP;
      }

      // 父节点中心点与所有子节点（卡片）整体的中心点对齐
      const childTops = children.map((childId) => positions.get(childId)?.y ?? 0);
      const childBottoms = children.map(
        (childId) => (positions.get(childId)?.y ?? 0) + getOwnHeight(childId)
      );
      const centerY = (Math.min(...childTops) + Math.max(...childBottoms)) / 2;
      positions.set(nodeId, { x, y: centerY - ownHeight / 2 });
    };

    // 根节点依次向下排布：已挂到父节点下的节点不再单独占位
    let rootCursor = 0;
    for (const nodeId of orderedIds) {
      if (parentOf.has(nodeId)) continue;
      placeBlock(nodeId, rootCursor);
      rootCursor += getBlockHeight(nodeId) + NODE_SEP;
    }

    // 按钮：按兄弟顺序嵌套在父节点内（相对父节点的偏移）
    const buttonIndexMap = new Map<string, number>();
    for (const node of pageNeuralStore.nodes) {
      if (graphStore.getGraphEntity(node.referId)?.type !== nodeTypes.button) continue;
      if (!node.parentNode) continue;
      const parentPosition = positions.get(node.parentNode);
      if (!parentPosition) continue;
      const index = buttonIndexMap.get(node.parentNode) ?? 0;
      buttonIndexMap.set(node.parentNode, index + 1);
      positions.set(node.nodeId, {
        x: parentPosition.x + BUTTON_LEFT,
        y: parentPosition.y + BUTTON_TOP + index * BUTTON_GAP,
      });
    }

    return positions;
  }

  /** 已缓存节点的绝对坐标：嵌套节点的相对坐标逐级叠加父节点 */
  function getAbsolutePosition(nodeId: string): { x: number; y: number } | undefined {
    const cached = positionCache.get(nodeId);
    if (!cached) return undefined;
    const parentNodeId = pageNeuralStore.nodes.find((node) => node.nodeId === nodeId)?.parentNode;
    if (!parentNodeId) return cached;
    const parentPosition = getAbsolutePosition(parentNodeId);
    return parentPosition
      ? { x: parentPosition.x + cached.x, y: parentPosition.y + cached.y }
      : cached;
  }

  /** 节点矩形：绝对坐标 + 估算尺寸 */
  interface NodeBox {
    x: number;
    y: number;
    width: number;
    height: number;
  }

  /** 节点的绝对矩形：未定位的节点返回 undefined */
  function getAbsoluteBox(nodeId: string): NodeBox | undefined {
    const node = pageNeuralStore.nodes.find((item) => item.nodeId === nodeId);
    const position = getAbsolutePosition(nodeId);
    if (!node || !position) return undefined;
    return { ...position, ...measureNode(node) };
  }

  /** 矩形是否相交：布局间距已包含留白，重合即视为冲突 */
  function isOverlapping(a: NodeBox, b: NodeBox): boolean {
    return (
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    );
  }

  /** 冲突避让：与已定位节点重合时整体下移到最下方相交节点的下方 */
  function resolveOverlap(node: GraphNode, absolute: { x: number; y: number }) {
    const boxes = pageNeuralStore.nodes
      .filter((item) => item.nodeId !== node.nodeId)
      .map((item) => getAbsoluteBox(item.nodeId))
      .filter((box): box is NodeBox => !!box);

    let box: NodeBox = { ...absolute, ...measureNode(node) };
    for (let guard = 0; guard < 100; guard += 1) {
      const conflicts = boxes.filter((item) => isOverlapping(item, box));
      if (!conflicts.length) break;
      const bottom = Math.max(...conflicts.map((item) => item.y + item.height));
      box = { ...box, y: bottom + NODE_SEP };
    }
    return { x: box.x, y: box.y };
  }

  /**
   * 新增节点的位置：优先紧贴同一父节点下已定位的兄弟节点，
   * 没有兄弟时按 dagre 重新布局取相对父节点的偏移，最后统一做冲突避让
   */
  function createPendingPosition(entity: GraphEntity, node: GraphNode): { x: number; y: number } {
    // 子按钮（容器按钮 / 动作的确认取消按钮）：嵌套在父节点内，按已定位兄弟顺序纵向排列
    if (entity.type === nodeTypes.button) {
      const index = pageNeuralStore.nodes.filter(
        (item) =>
          item.parentNode === node.parentNode &&
          item.nodeId !== node.nodeId &&
          positionCache.has(item.nodeId)
      ).length;
      return { x: BUTTON_LEFT, y: BUTTON_TOP + index * BUTTON_GAP };
    }

    // 已定位兄弟节点：与新增节点同属一个父节点，用于保证同一父节点的子节点相邻
    const parentId = getLayoutParentId(node.nodeId);
    const siblingBoxes = parentId
      ? pageNeuralStore.nodes
          .filter(
            (item) =>
              item.nodeId !== node.nodeId &&
              positionCache.has(item.nodeId) &&
              isLayoutNode(item) &&
              getLayoutParentId(item.nodeId) === parentId
          )
          .map((item) => getAbsoluteBox(item.nodeId))
          .filter((box): box is NodeBox => !!box)
      : [];

    let absolute: { x: number; y: number };
    if (siblingBoxes.length) {
      // 排列在最后一个兄弟下方，并与兄弟左对齐（同层同列）
      absolute = {
        x: Math.min(...siblingBoxes.map((box) => box.x)),
        y: Math.max(...siblingBoxes.map((box) => box.y + box.height)) + NODE_SEP,
      };
    } else {
      // 首个子节点：沿用布局结果相对父节点的偏移，父节点被拖拽后新节点仍紧随其后
      const positions = computeLayout();
      const layoutPosition = positions.get(node.nodeId);
      const parentLayout = node.parentNode ? positions.get(node.parentNode) : undefined;
      const parentPosition = node.parentNode ? getAbsolutePosition(node.parentNode) : undefined;
      const offset =
        layoutPosition && parentLayout
          ? { x: layoutPosition.x - parentLayout.x, y: layoutPosition.y - parentLayout.y }
          : (layoutPosition ?? { x: 0, y: 0 });
      absolute = parentPosition
        ? { x: parentPosition.x + offset.x, y: parentPosition.y + offset.y }
        : offset;
    }

    const parentPosition = node.parentNode ? getAbsolutePosition(node.parentNode) : undefined;
    const resolved = resolveOverlap(node, absolute);
    return parentPosition
      ? { x: resolved.x - parentPosition.x, y: resolved.y - parentPosition.y }
      : resolved;
  }

  /**
   * 写入布局结果：父节点先写、子节点按父节点的布局位置换算相对坐标，
   * 手动拖拽过的节点保持原位，其余节点回到布局位置
   */
  function applyLayout(positions: Map<string, { x: number; y: number }>) {
    // 先写父节点坐标，再换算子节点的相对坐标
    const parentMap = new Map(pageNeuralStore.nodes.map((node) => [node.nodeId, node.parentNode]));
    const depthCache = new Map<string, number>();
    const getDepth = (nodeId: string): number => {
      const cached = depthCache.get(nodeId);
      if (cached !== undefined) return cached;
      const parentNodeId = parentMap.get(nodeId);
      const depth = parentNodeId ? getDepth(parentNodeId) + 1 : 0;
      depthCache.set(nodeId, depth);
      return depth;
    };

    // 按嵌套深度分桶：父节点先于子节点写入，子节点才能按父节点的实际位置换算相对坐标
    const buckets: GraphNode[][] = [];
    for (const node of pageNeuralStore.nodes) {
      const depth = getDepth(node.nodeId);
      buckets[depth] = [...(buckets[depth] ?? []), node];
    }

    for (const bucket of buckets) {
      for (const node of bucket) {
        if (draggedNodeIds.has(node.nodeId)) continue;
        const absolute = positions.get(node.nodeId);
        if (!absolute) continue;

        // 嵌套节点保存相对父节点的偏移：父节点被拖拽时子节点随之移动
        if (node.parentNode) {
          const parentLayout = positions.get(node.parentNode);
          if (!parentLayout) continue;
          positionCache.set(node.nodeId, {
            x: absolute.x - parentLayout.x,
            y: absolute.y - parentLayout.y,
          });
          continue;
        }
        positionCache.set(node.nodeId, absolute);
      }
    }
  }

  /** 依据当前节点与连线重新排布：新增 / 删除节点后保持父节点与子节点整体居中 */
  function relayout() {
    if (!layoutReady) return;
    applyLayout(computeLayout());
  }

  // 节点增减（新增动作、删除动作）后重新排布，手动拖拽过的节点除外
  watch(
    () => pageNeuralStore.nodes.length,
    () => relayout()
  );

  /** 初始化布局：dagre 分层排布页面 / 容器 / 动作，按钮嵌套在父节点内 */
  function prepareLayout() {
    if (layoutReady) return;
    layoutReady = true;
    applyLayout(computeLayout());
  }

  const nodes = computed<Node<GraphNodeData>[]>(() => {
    prepareLayout();

    return pageNeuralStore.nodes.reduce<Node<GraphNodeData>[]>((result, node) => {
      const entity = graphStore.getGraphEntity(node.referId);
      if (!entity) return result;

      // 位置由布局写入缓存；缺失时（如新增节点尚未重排）临时补位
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

    // 新动作节点与其子按钮的坐标由 createPendingPosition 在节点列表重算时补位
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

  /** 拖拽结束：同步位置缓存并记录手动位置，避免后续重排把节点挪回布局位置 */
  function handleNodeDragStop({ node }: NodeDragEvent) {
    positionCache.set(node.id, { ...node.position });
    draggedNodeIds.add(node.id);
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
