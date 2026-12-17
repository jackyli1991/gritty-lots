import type { GraphActionType } from '@neural/types/actions';

import { invokeOpenConfirmAction } from './openConfirm';
import { invokeOpenDialogAction } from './openDialog';
import { invokeOpenDrawerAction } from './openDrawer';
import { invokeSendRequestAction } from './sendRequest';
import type { NextAction } from './utils';

/** 动作执行函数：入参为动作节点与触发动作时的上下文数据 */
export type ActionHandler = (action: NextAction, data?: Record<string, any>) => void;

/** 动作类型 → 执行函数：新增动作在此登记，由 runAction 统一分发 */
const actionHandlers: Partial<Record<GraphActionType, ActionHandler>> = {
  openDrawer: invokeOpenDrawerAction,
  openDialog: invokeOpenDialogAction,
  openConfirm: invokeOpenConfirmAction,
  sendRequest: invokeSendRequestAction,
};

/** 执行下一步操作：按动作类型分发，未实现的动作仅提示，不中断流程 */
export function runAction(action: NextAction | undefined, data?: Record<string, any>) {
  console.log('[Neural] 执行下一步操作:', action);

  if (!action) return;

  console.log('[Neural] 执行动作:', action.type, data);

  const handler = actionHandlers[action.type];
  if (!handler) {
    console.warn(`[Neural] 未实现的动作：${action.type}`);
    return;
  }

  handler(action, data);
}
