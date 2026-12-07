import type { DataModelOptions } from '@neural/types';

/** 校验数据模型是否有效 */
export function isDataModelValid(dataModel?: DataModelOptions | null): boolean {
  if (!dataModel) {
    return false;
  }
  if (dataModel.mode === 'custom') {
    return !!dataModel.customJson;
  } else if (dataModel.mode === 'reference') {
    return !!dataModel.referenceId;
  } else if (dataModel.mode === 'source') {
    return !!dataModel.sourceId;
  } else {
    return false;
  }
}
