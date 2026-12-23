import {
  createChildReferId,
  graphPageNodes,
  isHandleTypeAllowed,
  type GraphHandles,
} from '@neural/core/graph/actions';
import { generateId } from '@neural/core/utils/uuid';
import { containerSubTypes, nodeTypes } from '@neural/data/const';
import type {
  Container,
  DataModelMode,
  DataModelOptions,
  DataSource,
  GraphEdge,
  GraphNode,
  LayoutSplitterNode,
  Page,
} from '@neural/types';

interface GraphSource {
  pages: Page[];
  layouts: LayoutSplitterNode[];
  containers: Container[];
  dataSources: DataSource[];
}

/** 递归收集布局树中的全部面板容器 id（含嵌套分隔器） */
function collectContainerIds(splitter: LayoutSplitterNode): string[] {
  return splitter.children.flatMap((panel) => [
    panel.containerId,
    ...(panel.children[0] ? collectContainerIds(panel.children[0]) : []),
  ]);
}

/** 依据容器子类型读取节点配置（句柄 / 子节点） */
function getContainerDefinition(subType: string) {
  return graphPageNodes[subType];
}

/**
 * 依据页面 / 布局 / 容器 / 数据源之间的引用关系生成流程图数据
 * 节点只保存 nodeId 与 referId；边由引用关系推导，source / target 均为 nodeId
 * @param source 四类实体列表
 * @returns 图节点与图边
 */
export function buildGraphData(source: GraphSource): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const { pages, layouts, containers, dataSources } = source;

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  // referId → nodeId，保证同一实体只生成一个节点
  const nodeIdMap = new Map<string, string>();
  // 已有边的 source => target 组合，避免同一关系重复绘线
  const edgeKeySet = new Set<string>();

  // 页面节点的句柄配置：页面 → 容器的结构引用按其右句柄限制
  const pageHandles = graphPageNodes[nodeTypes.page]?.handles;

  /** 依据实体 id 判断节点种类：数据源为 data，页面为 page，容器取子类型（table / form / tabs ...） */
  function getReferIdKind(referId: string): string {
    if (dataSources.some((item) => item.id === referId)) return nodeTypes.data;
    if (pages.some((item) => item.id === referId)) return nodeTypes.page;
    const container = containers.find((item) => item.id === referId);
    return container?.subType ?? nodeTypes.container;
  }

  /** 依据实体 id 读取句柄配置：页面 / 容器取 graphPageNodes，数据源无配置（不限制） */
  function getReferIdHandles(referId: string): GraphHandles | undefined {
    if (pages.some((item) => item.id === referId)) return pageHandles;
    const container = containers.find((item) => item.id === referId);
    return container ? getContainerDefinition(container.subType)?.handles : undefined;
  }

  // 表格容器的页面按钮 / 操作按钮 id（按钮也作为节点参与绘图）
  const containerButtonIds = containers
    .filter((container) => container.subType === containerSubTypes.table)
    .flatMap((container) => [
      ...(container.props?.containerModel?.tableBtns ?? []),
      ...(container.props?.containerModel?.actionBtns ?? []),
    ])
    .map((button: { id?: string }) => button?.id ?? '');

  // 只允许真实存在的实体成为节点，避免生成无法展示信息的悬空节点（布局不参与绘图，其信息展示在页面节点上）
  const entityIds = new Set<string>([
    ...pages.map((item) => item.id),
    ...containers.map((item) => item.id),
    ...containerButtonIds,
    ...dataSources.map((item) => item.id ?? ''),
  ]);

  /** 确保实体存在对应节点，返回节点 id；parentNode 用于将节点嵌套到父节点内 */
  function ensureNode(referId?: string, parentNode?: string): string | undefined {
    if (!referId || !entityIds.has(referId)) return undefined;
    const exist = nodeIdMap.get(referId);
    if (exist) return exist;
    const nodeId = generateId(nodeTypes.node);
    nodeIdMap.set(referId, nodeId);
    nodes.push({ nodeId, referId, ...(parentNode ? { parentNode } : {}) });
    return nodeId;
  }

  /** 确保子节点存在（如确认按钮）：referId 由子节点类型与父实体 id 组成，同一父节点下唯一 */
  function ensureChildNode(ownerReferId: string, childType: string, parentNode: string): string {
    const referId = createChildReferId(childType, ownerReferId);
    const exist = nodeIdMap.get(referId);
    if (exist) return exist;
    const nodeId = generateId(nodeTypes.node);
    nodeIdMap.set(referId, nodeId);
    nodes.push({ nodeId, referId, parentNode });
    return nodeId;
  }

  /** 建立两条实体之间的引用边；dataLink 表示数据模型引用边（默认不展示），mode 记录获取方式 */
  function connect(
    fromReferId?: string,
    toReferId?: string,
    dataLink = false,
    mode?: DataModelMode
  ) {
    const sourceNodeId = ensureNode(fromReferId);
    const targetNodeId = ensureNode(toReferId);
    if (!sourceNodeId || !targetNodeId || sourceNodeId === targetNodeId) return;
    // 同一对实体可能既是结构引用又是数据模型引用，需分别成边
    const key = `${sourceNodeId}=>${targetNodeId}=>${dataLink ? 'data' : 'ref'}`;
    if (edgeKeySet.has(key)) return;
    edgeKeySet.add(key);
    edges.push({
      id: generateId(nodeTypes.edge),
      source: sourceNodeId,
      target: targetNodeId,
      ...(dataLink ? { dataLink: true, mode } : {}),
    });
  }

  /** 数据模型引用：source 模式连数据源，reference 模式连被引用实体；按上下句柄配置校验 */
  function connectDataModel(
    originReferId: string,
    originKind: string,
    dataModel?: DataModelOptions | null
  ) {
    if (!dataModel) return;
    const mode =
      dataModel.mode ?? (dataModel.referenceId ? 'reference' : dataModel.sourceId ? 'source' : '');
    if (mode !== 'source' && mode !== 'reference') return;
    const targetReferId = mode === 'source' ? dataModel.sourceId : dataModel.referenceId;
    if (!targetReferId) return;

    const targetKind = getReferIdKind(targetReferId);
    if (!isHandleTypeAllowed(getReferIdHandles(originReferId)?.top, targetKind)) return;
    if (!isHandleTypeAllowed(getReferIdHandles(targetReferId)?.top, originKind)) return;
    connect(originReferId, targetReferId, true, mode);
  }

  // 页面：直连其所用布局下的面板容器 + 页面级数据模型引用
  for (const page of pages) {
    ensureNode(page.id);
    const layout = layouts.find((item) => item.id === page.layoutId);
    if (layout) {
      for (const containerId of collectContainerIds(layout)) {
        const container = containers.find((item) => item.id === containerId);
        const containerHandles = container
          ? getContainerDefinition(container.subType)?.handles
          : undefined;
        // 页面右句柄允许容器、且容器左句柄允许页面时才建立结构引用
        const targetKind = getReferIdKind(containerId);
        if (!isHandleTypeAllowed(pageHandles?.right, targetKind)) continue;
        if (!isHandleTypeAllowed(containerHandles?.left, nodeTypes.page)) continue;
        connect(page.id, containerId);
      }
    }
    // 页面级数据源列表：仅 source 模式建立到数据源的引用边
    for (const item of page.props?.dataSourceList ?? []) {
      connectDataModel(page.id, nodeTypes.page, item);
    }
  }

  // 容器：容器级数据模型引用 + 按句柄配置的结构引用 + 子节点
  for (const container of containers) {
    const containerNodeId = ensureNode(container.id);
    if (!containerNodeId) continue;
    const definition = getContainerDefinition(container.subType);
    const handles = definition?.handles;
    connectDataModel(container.id, container.subType, container.props?.dataModel);

    // tabs 内容页引用：容器右句柄允许目标类型、且目标左句柄允许 tabs 节点时才建立
    if (container.subType === containerSubTypes.tabs) {
      const tabMaps: { referenceId?: string }[] | undefined =
        container.props?.containerModel?.tabMaps;
      if (!Array.isArray(tabMaps)) continue;
      for (const tab of tabMaps) {
        if (!tab.referenceId) continue;
        const targetKind = getReferIdKind(tab.referenceId);
        if (!isHandleTypeAllowed(handles?.right, targetKind)) continue;
        if (!isHandleTypeAllowed(getReferIdHandles(tab.referenceId)?.left, container.subType)) {
          continue;
        }
        connect(container.id, tab.referenceId);
      }
    }

    // 表格容器：页面按钮与操作按钮作为嵌套节点放入容器内（保持现有逻辑）
    if (container.subType === containerSubTypes.table) {
      const containerModel = container.props?.containerModel ?? {};
      const buttons = [...(containerModel.tableBtns ?? []), ...(containerModel.actionBtns ?? [])];
      for (const button of buttons) ensureNode(button?.id, containerNodeId);
      continue;
    }

    // 其他容器：按 childrenNode 配置生成子节点（如表单容器的确认按钮）
    for (const child of definition?.childrenNode ?? []) {
      ensureChildNode(container.id, child.type, containerNodeId);
    }
  }

  // 数据源：作为链路终点，仅确保节点存在（无入边即为未引用）
  for (const dataSource of dataSources) {
    ensureNode(dataSource.id);
  }

  return { nodes, edges };
}
