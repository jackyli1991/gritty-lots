import { generateId } from '@neural/core/utils/uuid';
import { nodeTypes } from '@neural/data/const';
import type {
  Container,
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

  // 只允许真实存在的实体成为节点，避免生成无法展示信息的悬空节点（布局不参与绘图，其信息展示在页面节点上）
  const entityIds = new Set<string>([
    ...pages.map((item) => item.id),
    ...containers.map((item) => item.id),
    ...dataSources.map((item) => item.id ?? ''),
  ]);

  /** 确保实体存在对应节点，返回节点 id */
  function ensureNode(referId?: string): string | undefined {
    if (!referId || !entityIds.has(referId)) return undefined;
    const exist = nodeIdMap.get(referId);
    if (exist) return exist;
    const nodeId = generateId(nodeTypes.node);
    nodeIdMap.set(referId, nodeId);
    nodes.push({ nodeId, referId });
    return nodeId;
  }

  /** 建立两条实体之间的引用边；dataLink 表示数据模型引用边（默认不展示） */
  function connect(fromReferId?: string, toReferId?: string, dataLink = false) {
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
      ...(dataLink ? { dataLink: true } : {}),
    });
  }

  /** 数据模型引用：source 模式连数据源，reference 模式连被引用实体 */
  function connectDataModel(originReferId: string, dataModel?: DataModelOptions | null) {
    if (!dataModel) return;
    const mode =
      dataModel.mode ?? (dataModel.referenceId ? 'reference' : dataModel.sourceId ? 'source' : '');
    if (mode === 'source') connect(originReferId, dataModel.sourceId, true);
    else if (mode === 'reference') connect(originReferId, dataModel.referenceId, true);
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
    ensureNode(container.id);
    connectDataModel(container.id, container.props?.dataModel);
    const tabMaps: { referenceId?: string }[] | undefined =
      container.props?.containerModel?.tabMaps;
    if (Array.isArray(tabMaps)) {
      for (const tab of tabMaps) connect(container.id, tab.referenceId);
    }
  }

  // 数据源：作为链路终点，仅确保节点存在（无入边即为未引用）
  for (const dataSource of dataSources) {
    ensureNode(dataSource.id);
  }

  return { nodes, edges };
}
