import { NeuralIcon } from '@neural/components';
import type { FormItemProps } from '@neural/components/form';
import { useApplyData } from '@neural/composables/useData';
import { resolveField } from '@neural/shared/utils';
// import type { TableColumn } from '@neural/types/table';
import { usePageNeuralStore } from '@neural/store';
import type { TabsModelValue } from '@neural/types/tabs';
import type { ComputedRef } from 'vue';
import { h } from 'vue';
import { z } from 'zod';

// tab数据源列表
function tabsList(): ComputedRef<Record<string, unknown>[]> {
  const pageNeuralStore = usePageNeuralStore();
  const activeContainer = pageNeuralStore.selectedContainer;
  if (!activeContainer) return [] as unknown as ComputedRef<Record<string, unknown>[]>;
  const { data } = useApplyData(activeContainer);
  return data as unknown as ComputedRef<Record<string, unknown>[]>;
}

// tab数据源列表中字段汇总
function tabsData() {
  const containerData = tabsList();
  const obj = {};
  // 确保包含所有字段
  if (Array.isArray(containerData.value)) {
    containerData.value.forEach((item) => {
      Object.assign(obj, item);
    });
  }
  return obj;
}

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
      label: 'tab栏及内容配置',
      formGroup: true,
      component: 'Panel',
      children: [
        {
          fieldName: 'nameField',
          label: '名称',
          component: 'FieldsSelect',
          class: 'col-span-1',
          componentProps: {
            selectionMode: 'single', // 只能选择一个字段
            customOption: false, // 不允许添加自定义选项
            data: tabsData,
            placeholder: '请选择',
          },
          tips: '名称对应字段',
        },
        {
          fieldName: 'valueField',
          label: 'tab值',
          component: 'FieldsSelect',
          class: 'col-span-1',
          componentProps: {
            selectionMode: 'single', // 只能选择一个字段
            customOption: false, // 不允许添加自定义选项
            data: tabsData,
            placeholder: '请选择',
          },
          tips: '值对应字段，不填使用数组索引',
        },
        {
          fieldName: 'numField',
          label: '徽标',
          component: 'FieldsSelect',
          class: 'col-span-1',
          componentProps: {
            selectionMode: 'single', // 只能选择一个字段
            customOption: false, // 不允许添加自定义选项
            data: tabsData,
            placeholder: '请选择',
          },
          tips: '徽标对应字段，不填不显示徽标',
        },
        {
          fieldName: 'tabMaps',
          label: 'tab自定义配置',
          component: 'EditorTable',
          class: 'col-span-full',
          componentProps: {
            columns: async ({ values }) => {
              const tabs = tabsList();
              // 根据配置的nameField 和 valueField 生成options选项
              const labelField = resolveField(values.nameField);
              const valueField = resolveField(values.valueField);
              const tabOptions = tabs.value?.map((item, index) => ({
                label: item[labelField || 'label'],
                value: valueField ? item[valueField] : index,
              }));
              return [
                {
                  field: 'tabKey',
                  title: '选择tab',
                  type: 'text',
                  align: 'center',
                  width: 100,
                  editConfig: {
                    enable: true,
                    component: 'Select',
                    fluid: true,
                    placeholder: '请选择tab',
                    options: tabOptions,
                    optionLabel: 'label',
                    optionValue: 'value',
                  },
                },
                {
                  field: 'referenceId',
                  title: '内容',
                  type: 'text',
                  align: 'center',
                  width: 160,
                  renderComponent: ({ row }: { row: Record<string, any> }) => {
                    const pageId = row.referenceId;
                    const pageNeuralStore = usePageNeuralStore();
                    const page = pageNeuralStore.getPage(pageId);
                    return page?.name || '-';
                  },
                  editConfig: {
                    enable: true,
                    component: 'PageTreePicker',
                    class: 'col-span-full',
                    componentProps: {
                      fluid: true,
                      filter: false, // 在编辑表格中开启后会报错，导致下拉框不显示
                      placeholder: '选择tab内容区域要渲染的页面/容器/组件',
                      selectMode: 'page', // 仅选择页面
                    },
                  },
                },
                {
                  field: 'badgeType',
                  title: '徽标类型',
                  type: 'text',
                  align: 'center',
                  width: 60,
                  editConfig: {
                    enable: true,
                    component: 'TagTypes',
                    class: 'col-span-full',
                    componentProps: {},
                  },
                },
                {
                  field: 'icon',
                  title: '图标',
                  type: 'icon',
                  align: 'center',
                  width: 60,
                  renderComponent: ({ row }: { row: Record<string, any> }) =>
                    h(NeuralIcon, { name: row.icon }),
                  editConfig: {
                    enable: true,
                    component: 'InputText',
                    class: 'col-span-full',
                    componentProps: {
                      fluid: true,
                      placeholder: '请输入Lucide图标',
                    },
                  },
                },
              ];
            },
          },
          tips: '配置tab显示内容，以及tab栏个性化展示。',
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
    nameField: [],
    valueField: [],
    numField: [],
    tabMaps: [],
  };
}
