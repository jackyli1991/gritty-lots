import { containerSubTypes } from '@neural/data/const';
import { fetchContainerData } from '@neural/shared/query';
import { usePageNeuralStore } from '@neural/store';
import type { Container, GraphNode } from '@neural/types';
import type { ActionButton } from '@neural/types/table';

/** 判断节点是否为表格容器的操作按钮：父节点为表格容器，且按钮配置在 actionBtns 中 */
function getActionButtonContainer(
  node: GraphNode,
  nodeById: Map<string, GraphNode>,
  containers: Container[]
): Container | undefined {
  const parent = node.parentNode ? nodeById.get(node.parentNode) : undefined;
  if (!parent) return undefined;
  return containers.find((container) => {
    if (container.subType !== containerSubTypes.table || container.id !== parent.referId) {
      return false;
    }
    const actionBtns: ActionButton[] = container.props?.containerModel?.actionBtns ?? [];
    return actionBtns.some((button) => button?.id === node.referId);
  });
}

/**
 * 依据节点 id 沿引用关系向上回溯，找到表格容器操作按钮对应的表格数据
 * 回溯路径包含嵌套父节点（parentNode）与结构引用边（非数据模型引用边）的来源节点
 * @param nodeId 起点节点 id（如操作按钮连出的动作节点、动作的确认 / 取消按钮）
 * @returns 表格数据数组的第一条记录（用于推导字段），未命中操作按钮或无数据时返回空对象
 */
export function getContainerData(nodeId: string): Record<string, unknown> {
  const { nodes, edges, containers } = usePageNeuralStore();
  const nodeById = new Map(nodes.map((node) => [node.nodeId, node]));

  const start = nodeById.get(nodeId);
  if (!start) return {};

  const visited = new Set<string>([start.nodeId]);
  const queue: GraphNode[] = [start];
  while (queue.length) {
    const node = queue.shift() as GraphNode;
    const container = getActionButtonContainer(node, nodeById, containers);
    if (container) {
      // 表格数据按行返回，取第一条用于获取字段
      const data = fetchContainerData(container.props?.dataModel as any, {
        entityId: container.id,
      });
      return Array.isArray(data) && data.length > 0 ? (data[0] as Record<string, unknown>) : {};
    }

    // 父节点（嵌套关系）与结构引用来源节点（连线关系）都是上一层节点
    const parent = node.parentNode ? nodeById.get(node.parentNode) : undefined;
    const sources = edges
      .filter((edge) => !edge.dataLink && edge.target === node.nodeId)
      .map((edge) => nodeById.get(edge.source));
    for (const next of [parent, ...sources]) {
      if (!next || visited.has(next.nodeId)) continue;
      visited.add(next.nodeId);
      queue.push(next);
    }
  }

  return {};
}
