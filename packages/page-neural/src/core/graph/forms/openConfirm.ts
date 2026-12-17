import type { FormItemProps } from '@neural/components/form';
import { IconTips } from '@neural/core/components/IconTips';
import { getContainerData } from '@neural/core/graph/utils';
import { SEVERITY_OPTIONS } from '@neural/data/options';
import { useGraphStore } from '@neural/store/graph';
import { z } from 'zod';

const schema: FormItemProps[] = [
  {
    label: '标题',
    fieldName: 'header',
    component: 'FieldsSelect',
    class: 'col-span-1',
    componentProps: {
      customOption: true, // 允许添加自定义内容
      placeholder: '输入内容/选择字段',
      data: () => {
        const graphStore = useGraphStore();
        return getContainerData(graphStore.selectedNodeId);
      },
    },
  },
  {
    label: '内容',
    fieldName: 'message',
    component: 'FieldsSelect',
    class: 'col-span-1',
    componentProps: {
      customOption: true, // 允许添加自定义内容
      placeholder: '输入内容/选择字段',
      data: () => {
        const graphStore = useGraphStore();
        return getContainerData(graphStore.selectedNodeId);
      },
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
        { label: '顶部左侧', value: 'topleft' },
        { label: '顶部右侧', value: 'topright' },
        { label: '顶部居中', value: 'top' },
        { label: '屏幕居中', value: 'center' },
      ],
    },
  },
  {
    label: '图标',
    fieldName: 'icon',
    component: 'InputText',
    class: 'col-span-1',
    componentProps: {
      placeholder: '图标名称',
    },
    tips: IconTips,
  },
  {
    label: '关闭按钮文本',
    fieldName: 'rejectLabel',
    component: 'Input',
    class: 'col-span-1',
    componentProps: {
      maxlength: 12,
      placeholder: '默认为：关闭',
    },
  },
  {
    label: '确认按钮文本',
    fieldName: 'acceptLabel',
    component: 'Input',
    class: 'col-span-1',
    componentProps: {
      maxlength: 12,
      placeholder: '默认为：确认',
    },
  },
  {
    label: '确认按钮类型',
    fieldName: 'acceptSeverity',
    component: 'TagTypes',
    class: 'col-span-1',
    componentProps: {
      options: SEVERITY_OPTIONS,
    },
  },
  {
    label: 'Tailwind类名',
    fieldName: 'class',
    component: 'Input',
    class: 'col-span-1',
    componentProps: {
      maxlength: 120,
      placeholder: '请输入',
    },
    tips: 'Tailwind类名，用于自定义样式',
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
    header: [],
    message: [],
    icon: '',
    position: 'center',
    rejectLabel: '关闭',
    acceptLabel: '确认',
    acceptSeverity: 'primary',
    class: '',
  };
}
