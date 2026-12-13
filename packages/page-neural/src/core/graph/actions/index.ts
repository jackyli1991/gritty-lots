/** 动作分类 */
export type GraphActionGroupType = 'window' | 'http' | 'table';

/** 动作分类定义：面板按分类分组展示 */
export interface GraphActionGroup {
  type: GraphActionGroupType;
  label: string;
}

/** 按钮节点可连接的动作类型 */
export type GraphActionType =
  | 'openDrawer'
  | 'openDialog'
  | 'openConfirm'
  | 'sendRequest'
  | 'refreshTable'
  | 'exportTable';

export interface GraphAction {
  type: GraphActionType;
  group: GraphActionGroupType;
  label: string;
  icon: string;
  severity: 'secondary' | 'success' | 'info' | 'warn' | 'danger' | 'contrast';
  description: string;
}

/** 可选动作分类列表 */
export const graphActionGroups: GraphActionGroup[] = [
  { type: 'window', label: '开启窗口' },
  { type: 'http', label: 'HTTP 请求' },
  { type: 'table', label: '表格操作' },
];

/** 可选动作列表：点击即可为选中按钮节点建立连接 */
export const graphActions: GraphAction[] = [
  {
    type: 'openDrawer',
    group: 'window',
    label: '抽屉',
    icon: 'PanelRight',
    severity: 'success',
    description: '执行时从侧边滑出抽屉',
  },
  {
    type: 'openDialog',
    group: 'window',
    label: '弹窗',
    icon: 'AppWindow',
    severity: 'info',
    description: '执行时弹出对话框',
  },
  {
    type: 'openConfirm',
    group: 'window',
    label: '确认框',
    icon: 'CircleHelp',
    severity: 'warn',
    description: '执行前弹出二次确认',
  },
  {
    type: 'sendRequest',
    group: 'http',
    label: '发送请求',
    icon: 'Send',
    severity: 'info',
    description: '按配置发起 HTTP 请求',
  },
  {
    type: 'refreshTable',
    group: 'table',
    label: '刷新表格',
    icon: 'RefreshCw',
    severity: 'secondary',
    description: '重新加载表格数据',
  },
  {
    type: 'exportTable',
    group: 'table',
    label: '导出数据',
    icon: 'Download',
    severity: 'secondary',
    description: '导出当前表格数据',
  },
];

/** 按类型获取动作定义 */
export function getGraphAction(type?: string): GraphAction | undefined {
  return graphActions.find((item) => item.type === type);
}
