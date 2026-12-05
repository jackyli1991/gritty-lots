import type { FormItemProps } from '@neural/components/form';

// 图片列自定义表单配置
export const formSchema: FormItemProps[] = [
  {
    fieldName: 'imageSize',
    label: '图片大小',
    component: 'InputNumber',
    componentProps: { suffix: 'px', min: 10 },
  },
  {
    fieldName: 'imageBorderRadius',
    label: '圆角半径',
    component: 'InputNumber',
    componentProps: { suffix: 'px', min: 0 },
  },
];

// 表单默认值
export const defaultValue: Record<string, unknown> = {
  imageSize: 28,
  imageBorderRadius: 6,
};
