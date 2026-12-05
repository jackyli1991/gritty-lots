import type { FormItemProps } from '@neural/components/form';

// 颜色列自定义表单配置
export const formSchema: FormItemProps[] = [
  {
    fieldName: 'showColorValue',
    label: '显示颜色值',
    component: 'ToggleSwitch',
    componentProps: {},
    tips: '关闭后仅显示颜色块，不显示颜色文本',
  },
];

// 表单默认值
export const defaultValue: Record<string, unknown> = {
  showColorValue: true,
};
