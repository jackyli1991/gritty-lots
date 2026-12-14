import type { ActionButton } from '@neural/types/table';

import { runAction } from './run';
import { getNextAction } from './utils';

/**
 * 统一按钮点击事件：按按钮节点在图中连接的下一步操作执行对应动作
 * @param button 按钮配置（id 即按钮节点关联的实体 id）
 * @param data 按钮所在行的数据
 */
export function invokeButtonAction(button: ActionButton, data?: Record<string, any>) {
  runAction(getNextAction(button.id), data);
}
