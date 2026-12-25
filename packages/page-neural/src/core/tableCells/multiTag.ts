import type { FormItemProps } from '@neural/components/form';
import { dataModel } from '@neural/data/dataModel';
import { fetchContainerData } from '@neural/shared/query';
import { normalizeEnumOptions } from '@neural/shared/utils';
import type { TableColumn } from '@neural/types/table';

// 多字段列自定义表单配置
export const formSchema: FormItemProps[] = [
  {
    fieldName: 'dataModel',
    label: '枚举数据',
    component: 'DataSourcePicker',
    class: 'col-span-full',
    componentProps: { referenceScopes: ['@page', '@current'] },
  },
  {
    fieldName: 'severityMaps',
    label: '枚举显示标签类型',
    component: 'EditorTable',
    class: 'col-span-full',
    componentProps: {
      columns: async ({ values }) => {
        // 优先读缓存：引用模式按宽松前缀匹配被引用实体实例，命中即不重复请求
        let options = (await fetchContainerData(values.dataModel, { entityId: values.id })) || [];
        try {
          options = normalizeEnumOptions(options);
        } catch {
          options = [];
        }
        return [
          {
            field: 'value',
            title: '枚举值',
            type: 'text',
            align: 'center',
            width: 100,
            editConfig: {
              enable: true,
              component: 'Select',
              fluid: true,
              placeholder: '请选择枚举值',
              options: normalizeEnumOptions(options),
              optionLabel: 'label',
              optionValue: 'value',
            },
          },
          {
            field: 'severity',
            title: '标签类型',
            type: 'text',
            align: 'center',
            width: 100,
            editConfig: {
              enable: true,
              component: 'TagTypes',
              class: 'col-span-full',
              componentProps: {},
            },
          },
        ] as Omit<TableColumn, 'id'>[];
      },
    },
    tips: '配置枚举值要显示的标签类型',
  },
  {
    fieldName: 'defaultSeverity',
    label: '默认标签类型',
    component: 'TagTypes',
    class: 'col-span-1',
    componentProps: {},
    tips: '在枚举数据没有指定标签类型时，使用此类型',
  },
  {
    fieldName: 'maxTags',
    label: '最大显示数量',
    component: 'InputNumber',
    class: 'col-span-1',
    componentProps: { min: 1 },
    tips: '最多显示的标签数量，超出时+n显示',
  },
];

export const defaultValue: Record<string, unknown> = {
  maxTags: 2,
  defaultSeverity: 'info',
  severityMaps: [],
  dataModel: {
    ...dataModel,
  },
};
