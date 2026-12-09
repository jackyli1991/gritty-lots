// 选项卡映射关系单项定义
export type TabMap = {
  tabKey: string /** 选项卡key */;
  referenceId: string /** 内容引用id */;
  badgeType?: string /** 徽标类型 */;
  icon?: string /** 图标 */;
};

export interface TabsModelValue {
  size: 'small' | 'medium' | 'large' /** 尺寸 */;
  nameField: string[] /** 选项卡名称字段 */;
  valueField: string[] /** 选项卡值字段 */;
  numField: string[] /** 选项卡数值字段 */;
  tabMaps: TabMap[] /** 选项卡映射关系 */;
}
