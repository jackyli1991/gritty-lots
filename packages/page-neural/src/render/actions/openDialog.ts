import { nodeTypes } from '@neural/data/const';
import type { Field } from '@neural/types/table';
import { ref } from 'vue';

import { runAction } from './run';
import { getNextAction, getReferenceReferId, type NextAction } from './utils';

/** 弹窗弹出位置：屏幕居中 / 四边 / 四角 */
export type DialogPosition =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'topleft'
  | 'topright'
  | 'bottomleft'
  | 'bottomright';

/** 弹窗配置：由图形编辑器写入动作节点 data */
export interface OpenDialogModel {
  /** 标题 */
  header?: Field[];
  /** 副标题 */
  subHeader?: Field[];
  /** 弹出位置 */
  position?: DialogPosition;
  /** 关闭按钮 */
  showCloseIcon?: boolean;
  /** 关闭按钮文本 */
  closeBtnText?: string;
  /** 确认按钮 */
  showConfirmBtn?: boolean;
  /** 确认按钮文本 */
  confirmBtnText?: string;
  /** 确认按钮类型 */
  confirmSeverity?: string;
  /** Tailwind 类名 */
  class?: string;
}

/** 弹窗配置：渲染层弹窗组件绑定 */
export const dialogModel = ref<OpenDialogModel>({});

/** 弹窗显隐：渲染层弹窗组件绑定 */
export const dialogVisible = ref(false);

/** 弹窗引用的内容节点 id：渲染层按类型渲染页面 / 容器 */
export const dialogReferId = ref<string | undefined>(undefined);

/** 当前动作节点与上下文数据：确认后继续沿图执行 */
let currentAction: NextAction | undefined;
export let currentData: Record<string, any> | undefined;

/**
 * 关闭弹窗：只切换显隐
 * 配置需保留到关闭动画结束，否则动画途中 position 会回退到默认值
 */
export function closeDialog() {
  dialogVisible.value = false;
}

/** 重置弹窗：关闭动画结束后再清理配置与上下文 */
export function resetDialog() {
  dialogModel.value = {};
  currentAction = undefined;
  currentData = undefined;
}

/** 确认弹窗：关闭弹窗后继续执行图中的下一个动作 */
export function confirmDialog() {
  const action = currentAction;
  const data = currentData;
  if (action) runAction(getNextAction(`${nodeTypes.confirmButton}:${action.targetId}`), data);
}

/** 取消弹窗：关闭弹窗后继续执行取消按钮连接的下一步动作 */
export function cancelDialog() {
  const action = currentAction;
  const data = currentData;
  closeDialog();
  if (action) runAction(getNextAction(`${nodeTypes.cancelButton}:${action.targetId}`), data);
}

/**
 * 弹窗动作：按动作节点配置展示对话框
 * 点击确认后继续执行图中的下一个动作，关闭则终止后续动作
 * @param action 动作节点（data 为弹窗配置）
 * @param data 触发动作时的上下文数据（如表格行数据）
 */
export function invokeOpenDialogAction(action: NextAction, data?: Record<string, any>) {
  currentAction = action;
  currentData = data;
  dialogReferId.value = getReferenceReferId(action.targetId);
  dialogModel.value = action.data as OpenDialogModel;
  dialogVisible.value = true;
}
