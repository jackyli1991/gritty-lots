import type { FormItemProps } from '@neural/components/form';

// 链接列自定义表单配置
export const formSchema: FormItemProps[] = [
  {
    fieldName: 'rows',
    label: '最多显示行数',
    component: 'InputNumber',
    componentProps: { min: 1 },
    tips: '最多显示的行数，超出时省略号显示',
  },
];

// 表单默认值
export const defaultValue: Record<string, unknown> = {
  rows: 1,
};
