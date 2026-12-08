import type { FormItemProps } from '@neural/components/form';
import type { TabsModelValue } from '@neural/types/tabs';
// import type { TableColumn } from '@neural/types/table';
import { z } from 'zod';

/**
 * 构建表格表单 schema。
 * 延迟到首次访问时执行：tableColumnSchema 所在模块与 models/attrs 存在循环依赖，
 * 模块初始化阶段读取会触发 TDZ（Cannot access before initialization）。
 */
function buildSchema(): FormItemProps[] {
  return [
    {
      label: '基础配置',
      formGroup: true,
      component: 'Panel',
      children: [
        {
          fieldName: 'size',
          label: '尺寸',
          component: 'SelectButton',
          class: 'col-span-2',
          componentProps: {
            options: [
              { label: '小', value: 'small' },
              { label: '中', value: 'medium' },
              { label: '大', value: 'large' },
            ],
          },
        },
      ],
    },
    {
      label: '字段映射关系',
      formGroup: true,
      component: 'Panel',
      children: [
        {
          fieldName: 'nameField',
          label: '名称',
          component: 'Input',
          class: 'col-span-1',
          componentProps: {},
          tips: '名称对应字段',
        },
        {
          fieldName: 'valueField',
          label: 'tab值',
          component: 'Input',
          class: 'col-span-1',
          componentProps: {},
          tips: '值对应字段，不填使用数值索引',
        },
        {
          fieldName: 'numField',
          label: '徽标',
          component: 'Input',
          class: 'col-span-1',
          componentProps: {},
          tips: '徽标对应字段，不填不显示徽标',
        },
      ],
    },
  ];
}

/** schema 缓存：保证多次访问返回同一引用 */
let cachedSchema: FormItemProps[] | null = null;

/** 获取表格表单 schema（首次访问时构建） */
function getSchema(): FormItemProps[] {
  cachedSchema ??= buildSchema();
  return cachedSchema;
}

const rules = z.object({});

export default {
  // 表单配置（schema 用 getter 延迟构建，规避循环依赖的初始化顺序问题）
  formConfig: {
    get schema() {
      return getSchema();
    },
    rules,
    columns: 3,
  },
  // 弹窗配置
  // modalConfig: {
  //   header: '表格配置',
  //   component: 'dialog',
  //   class: 'w-[50vw]',
  // },
};

/**
 * 创建选项卡容器表单模型
 */
export function createTabs(): TabsModelValue {
  return {
    size: 'medium',
    nameField: '',
    valueField: '',
    numField: '',
  };
}
