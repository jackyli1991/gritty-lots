import NeuralIcon from '@neural/components/icon';
import { nodeTypes } from '@neural/data/const';
import { getFieldsData } from '@neural/render/utils/common';
import type { Field } from '@neural/types/table';
import type { ConfirmationOptions } from 'primevue/confirmationoptions';
import type { ConfirmationServiceMethods } from 'primevue/confirmationservice';
import { ref, h } from 'vue';

import { runAction } from './run';
import { getNextAction, type NextAction } from './utils';

/** 确认框分组：只由渲染层动作确认框响应，避免与编辑器确认框同时弹出 */
export const CONFIRM_DIALOG_GROUP = 'neural-action-confirm';

/** 确认服务实例：动作在组件外执行，无法 inject，由渲染层确认框组件挂载时注入 */
let confirmService: ConfirmationServiceMethods | undefined;

/** 确认框自定义类名：渲染层确认框组件读取后绑定到根节点样式 */
export const confirmDialogClass = ref('');

/** 注入确认服务实例（渲染层确认框组件挂载时调用） */
export function setConfirmService(service: ConfirmationServiceMethods) {
  confirmService = service;
}

/** 确认框配置：字段与 core/graph/forms/openConfirm.ts 的表单一致 */
export interface OpenConfirmModel {
  /** 标题 */
  header?: Field[];
  /** 内容 */
  message?: Field[];
  /** 图标 */
  icon?: string;
  /** 弹出位置 */
  position?: ConfirmationOptions['position'];
  /** 关闭按钮文本 */
  rejectLabel?: string;
  /** 确认按钮文本 */
  acceptLabel?: string;
  /** 确认按钮类型 */
  acceptSeverity?: string;
  /** Tailwind 类名 */
  class?: string;
}

/** 清理确认框状态：避免自定义类名影响下一次弹窗 */
function resetConfirmState() {
  confirmDialogClass.value = '';
}

/**
 * 二次确认动作：按动作节点配置弹出 ConfirmDialog
 * 确认后继续执行图中的下一个动作，取消则终止后续动作
 * @param action 动作节点（data 为确认框配置）
 * @param data 触发动作时的上下文数据（如表格行数据）
 */
export function invokeOpenConfirmAction(action: NextAction, data?: Record<string, any>) {
  if (!confirmService) {
    console.warn('[Neural] 确认框未挂载，二次确认动作已跳过');
    return;
  }

  const model = action.data as OpenConfirmModel;
  // 自定义类名随动作配置变化，写入后由确认框组件绑定到根节点
  confirmDialogClass.value = model.class || '';

  confirmService.require({
    group: CONFIRM_DIALOG_GROUP,
    header: getFieldsData(data, model.header) || '确认',
    message: getFieldsData(data, model.message) || '',
    position: model.position || 'center',
    rejectLabel: model.rejectLabel || '关闭',
    acceptLabel: model.acceptLabel || '确认',
    icon: model.icon ? h(NeuralIcon, { name: model.icon || '', size: 18 }) : undefined,
    rejectProps: {
      severity: 'secondary',
      outlined: true,
      size: 'small',
    },
    acceptProps: {
      size: 'small',
      severity: model.acceptSeverity || 'primary',
    },
    accept: () => {
      resetConfirmState();
      runAction(getNextAction(`${nodeTypes.confirmButton}:${action.targetId}`), data);
    },
    reject: resetConfirmState,
  });
}
