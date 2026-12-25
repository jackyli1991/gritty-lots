import type { FormItemProps } from '@neural/components/form';
import { dataModel } from '@neural/data/dataModel';
import { fetchContainerData } from '@neural/shared/query';
import { normalizeEnumOptions } from '@neural/shared/utils';
import type { TableColumn } from '@neural/types/table';

// 链接列自定义表单配置
export const formSchema: FormItemProps[] = [
  {
    fieldName: 'dataModel',
    label: '枚举数据',
    component: 'DataSourcePicker',
    class: 'col-span-full',
    componentProps: { referenceScopes: ['@page', '@current'] },
  },
  {
    fieldName: 'statusMaps',
    label: '状态显示颜色',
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
              options,
              optionLabel: 'label',
              optionValue: 'value',
            },
          },
          {
            field: 'color',
            title: '颜色',
            type: 'color',
            align: 'center',
            width: 100,
            editConfig: {
              enable: true,
              component: 'ColorPicker',
            },
          },
          {
            field: 'animation',
            title: '动画',
            type: 'text',
            align: 'center',
            width: 100,
            editConfig: {
              enable: true,
              component: 'ToggleSwitch',
              class: 'col-span-full',
              componentProps: {
                fluid: true,
              },
            },
          },
        ] as Omit<TableColumn, 'id'>[];
      },
    },
    tips: '配置状态值对应的颜色和动画效果',
  },
];

// 表单默认值
export const defaultValue: Record<string, unknown> = {
  dataModel: {
    ...dataModel,
  },
  statusMaps: [],
};
