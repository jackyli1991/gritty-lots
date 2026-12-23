import type { FormItemProps } from '@neural/components/form';
import { getFormSchema } from '@neural/core/models';
import { z } from 'zod';

const fieldSetMaps: string[] = [
  'dataModel', // 数据模型
];

// 表单项
export const schema1: FormItemProps[] = getFormSchema(fieldSetMaps, {
  dataModel: {
    referenceScopes: [], // 数据源引用范围
    enableResponseField: false, // 关闭响应字段配置
  },
});

const schema: FormItemProps[] = schema1.flatMap((item) => item.children || []);

const rules = z.object({});

export default {
  // 表单配置
  formConfig: {
    schema,
    rules,
    columns: 2,
    autoComplete: false,
    submitText: '确认',
  },
  // 弹窗配置
  modalConfig: {
    header: '添加数据源',
    class: 'w-1/2',
    component: 'dialog',
  },
};
