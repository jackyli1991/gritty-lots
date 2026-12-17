import { nodeTypes } from '@neural/data/const';
import type { Field } from '@neural/types/table';
import { ref } from 'vue';

import { runAction } from './run';
import { getNextAction, getReferenceReferId, type NextAction } from './utils';

/** 抽屉弹出位置：左侧 / 右侧 / 顶部 / 底部 / 全屏 */
export type DrawerPosition = 'left' | 'right' | 'top' | 'bottom' | 'full';

/** 抽屉配置：字段与 core/graph/forms/openDrawer.ts 的表单一致 */
export interface OpenDrawerModel {
  /** 标题 */
  header?: Field[];
  /** 副标题 */
  subHeader?: Field[];
  /** 弹出位置 */
  position?: DrawerPosition;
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

/** 抽屉配置：渲染层抽屉组件绑定 */
export const drawerModel = ref<OpenDrawerModel>({});

/** 抽屉显隐：渲染层抽屉组件绑定 */
export const drawerVisible = ref(false);
export const drawerReferId = ref<string | undefined>(undefined);

/** 当前动作节点与上下文数据：确认后继续沿图执行 */
let currentAction: NextAction | undefined;
export let currentData: Record<string, any> | undefined;

/**
 * 关闭抽屉：只切换显隐
 * 配置需保留到关闭动画结束，否则动画途中 position 会回退到默认值（表现为始终在右侧关闭）
 */
export function closeDrawer() {
  drawerVisible.value = false;
}

/** 重置抽屉：关闭动画结束后再清理配置与上下文 */
export function resetDrawer() {
  drawerModel.value = {};
  currentAction = undefined;
  currentData = undefined;
}

/** 确认抽屉：关闭抽屉后继续执行图中的下一个动作 */
export function confirmDrawer() {
  const action = currentAction;
  const data = currentData;
  if (action) runAction(getNextAction(`${nodeTypes.confirmButton}:${action.targetId}`), data);
}

/** 取消抽屉：关闭抽屉后继续执行取消按钮连接的下一步动作 */
export function cancelDrawer() {
  const action = currentAction;
  const data = currentData;
  closeDrawer();
  if (action) runAction(getNextAction(`${nodeTypes.cancelButton}:${action.targetId}`), data);
}

/**
 * 抽屉动作：按动作节点配置展示抽屉
 * 点击确认后继续执行图中的下一个动作，关闭则终止后续动作
 * @param action 动作节点（data 为抽屉配置）
 * @param data 触发动作时的上下文数据（如表格行数据）
 */
export function invokeOpenDrawerAction(action: NextAction, data?: Record<string, any>) {
  currentAction = action;
  drawerReferId.value = getReferenceReferId(action.targetId);
  currentData = data;
  drawerModel.value = action.data as OpenDrawerModel;
  drawerVisible.value = true;
}
