import type { FormItemProps } from '@neural/components/form';
import { z } from 'zod';

const schema: FormItemProps[] = [
  {
    label: '标题',
    fieldName: 'header',
    component: 'Input',
    class: 'col-span-1',
    componentProps: {
      maxlength: 20,
      placeholder: '请输入抽屉标题',
    },
  },
  {
    label: '副标题',
    fieldName: 'subHeader',
    component: 'Input',
    class: 'col-span-1',
    componentProps: {
      maxlength: 50,
      placeholder: '请输入抽屉副标题',
    },
  },
  {
    label: '弹出位置',
    fieldName: 'position',
    component: 'SelectButton',
    class: 'col-span-1',
    componentProps: {
      allowEmpty: false,
      options: [
        { label: '左侧', value: 'left' },
        { label: '右侧', value: 'right' },
        { label: '顶部', value: 'top' },
        { label: '底部', value: 'bottom' },
        { label: '全屏', value: 'full' },
      ],
    },
  },
  {
    label: '关闭按钮',
    fieldName: 'showCloseIcon',
    component: 'ToggleButton',
    class: 'col-span-1',
    componentProps: {
      onLabel: '显示',
      offLabel: '隐藏',
    },
  },
  {
    label: '关闭按钮文本',
    fieldName: 'closeBtnText',
    component: 'Input',
    class: 'col-span-1',
    componentProps: {
      maxlength: 12,
      placeholder: '默认为：关闭',
    },
    dependencies: {
      trigger: ['showCloseIcon'],
      resolve: ({ values }: { values: Record<string, any> }) => ({
        hidden: !values.showCloseIcon,
      }),
    },
  },
  {
    label: '确认按钮',
    fieldName: 'showConfirmBtn',
    component: 'ToggleButton',
    class: 'col-span-1',
    componentProps: {
      onLabel: '显示',
      offLabel: '隐藏',
    },
  },
  {
    label: '确认按钮文本',
    fieldName: 'confirmBtnText',
    component: 'Input',
    class: 'col-span-1',
    componentProps: {
      maxlength: 12,
      placeholder: '默认为：确认',
    },
    dependencies: {
      trigger: ['showConfirmBtn'],
      resolve: ({ values }: { values: Record<string, any> }) => ({
        hidden: !values.showConfirmBtn,
      }),
    },
  },
  {
    label: 'Tailwind类名',
    fieldName: 'class',
    component: 'Input',
    class: 'col-span-1',
    componentProps: {
      maxlength: 12,
      placeholder: '请输入',
    },
    tips: 'Tailwind类名，用于自定义抽屉样式',
  },
];

const rules = z.object({
  // description: z.string().min(1, '页面描述'),
});

export default {
  // 表单配置
  formConfig: {
    schema,
    rules,
    columns: 1,
    autoComplete: true,
  },
  // 弹窗配置
  modalConfig: {},
};

/**
 * 创建抽屉容器表单模型
 */
export function createModel(): Record<string, any> {
  return {
    header: '',
    subHeader: '',
    position: 'right',
    showCloseIcon: true,
    closeBtnText: '关闭',
    showConfirmBtn: true,
    confirmBtnText: '确认',
    class: '',
  };
}
