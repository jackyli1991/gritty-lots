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

  /** 数据模型引用：source 模式连数据源，reference 模式连被引用实体 */
  function connectDataModel(originReferId: string, dataModel?: DataModelOptions | null) {
    if (!dataModel) return;
    const mode =
      dataModel.mode ?? (dataModel.referenceId ? 'reference' : dataModel.sourceId ? 'source' : '');
    if (mode === 'source') connect(originReferId, dataModel.sourceId, true, mode);
    else if (mode === 'reference') connect(originReferId, dataModel.referenceId, true, mode);
  }

  // 页面：直连其所用布局下的面板容器 + 页面级数据模型引用
  for (const page of pages) {
    ensureNode(page.id);
    const layout = layouts.find((item) => item.id === page.layoutId);
    if (layout) {
      for (const containerId of collectContainerIds(layout)) connect(page.id, containerId);
    }
    connectDataModel(page.id, page.props?.dataModel);
  }

  // 容器：容器级数据模型引用 + tabs 内容页引用
  for (const container of containers) {
    const containerNodeId = ensureNode(container.id);
    connectDataModel(container.id, container.props?.dataModel);
    const tabMaps: { referenceId?: string }[] | undefined =
      container.props?.containerModel?.tabMaps;
    if (Array.isArray(tabMaps)) {
      for (const tab of tabMaps) connect(container.id, tab.referenceId);
    }

    // 表格容器：页面按钮与操作按钮作为嵌套节点放入容器内
    if (container.subType === containerSubTypes.table) {
      const containerModel = container.props?.containerModel ?? {};
      const buttons = [...(containerModel.tableBtns ?? []), ...(containerModel.actionBtns ?? [])];
      for (const button of buttons) ensureNode(button?.id, containerNodeId);
    }
  }

  // 数据源：作为链路终点，仅确保节点存在（无入边即为未引用）
  for (const dataSource of dataSources) {
    ensureNode(dataSource.id);
  }

  return { nodes, edges };
}
