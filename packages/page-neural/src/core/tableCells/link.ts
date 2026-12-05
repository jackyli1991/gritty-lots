import type { FormItemProps } from '@neural/components/form';

// 链接列自定义表单配置
export const formSchema: FormItemProps[] = [
  {
    fieldName: 'linkText',
    label: '链接文本',
    component: 'Input',
    componentProps: { placeholder: '自定义链接文本', maxLength: 20 },
  },
];

// 表单默认值
export const defaultValue: Record<string, unknown> = {
  linkText: '点击查看',
};
