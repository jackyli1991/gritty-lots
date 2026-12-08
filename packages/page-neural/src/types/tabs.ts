import type { DataModelOptions } from '@neural/types';

export interface TabsModelValue {
  size: 'small' | 'medium' | 'large' /** 尺寸 */;
  dataModel: DataModelOptions /** 数据模型 */;
}
