import type { FormItemProps } from '@neural/components/form';
import TableCellMultiFields from '@neural/core/attrs/container/table-cell-multi-fields.vue';

// 多字段列自定义表单配置
export const formSchema: FormItemProps[] = [
  {
    fieldName: 'fields',
    label: '字段布局及配置',
    renderComponent: TableCellMultiFields,
    class: 'col-span-full',
    componentProps: {},
  },
];

export const defaultValue: Record<string, unknown> = {
  fields: null,
};
