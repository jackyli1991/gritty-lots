import { usePageNeuralStore } from '@neural/store';
import { type GraphActionType } from '@neural/types/actions';

/** 下一步操作：动作类型取自节点 referId，配置取自节点 data */
export interface NextAction {
  /** 实体 referId（按钮 / 页面 / 容器等）（动作执行后继续取下一步） */
  id: string;
  /** 目标动作节点的 nodeId：动作执行后可继续沿该节点取下一步 */
  targetId: string;
  /** 动作类型（如 openConfirm） */
  type: GraphActionType;
  /** 动作配置（由图形编辑器写入节点 data） */
  data: Record<string, any>;
}

/**
 * 统一的获取下一步操作方法：先按 id 找到起始节点，再沿出边找到目标动作节点
 * 只有动作节点可执行，页面 / 容器 / 数据源等实体节点忽略
 * @param referId 实体 referId（按钮 / 页面 / 容器等），或节点 nodeId（动作执行后继续取下一步）
 */
export function getNextAction(referId: string): NextAction | undefined {
  if (!referId) return undefined;

  const { nodes, edges } = usePageNeuralStore();
  const node = nodes.find((item) => item.referId === referId);
  if (!node) return undefined;

  for (const edge of edges) {
    if (edge.source !== node.nodeId) continue;
    const target = nodes.find((item) => item.nodeId === edge.target);
    if (!target) continue;
    const action = {
      id: referId,
      targetId: target.nodeId,
      type: target.referId as GraphActionType,
      data: target.data ?? {},
    };
    return action;
  }

  return undefined;
}

/**
 * 获取引用节点的实体 referId：根据动作节点的 nodeId 找到其引用的实体 referId
 * @param id 动作节点的 nodeId
 * @returns 引用节点的实体 referId
 */
export function getReferenceReferId(id: string): string | undefined {
  if (!id) return undefined;

  const { nodes, edges } = usePageNeuralStore();
  const edge = edges.find((item) => item.source === id);
  if (!edge) return undefined;
  const target = edge.target;

  const node = nodes.find((item) => item.nodeId === target);
  if (!node) return undefined;
  return node.referId;
}
