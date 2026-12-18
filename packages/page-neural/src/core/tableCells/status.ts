import type { FormItemProps } from '@neural/components/form';
import { dataModel } from '@neural/data/dataModel';
import { fetchPreviewData } from '@neural/shared/query';
import { normalizeEnumOptions } from '@neural/shared/utils';
import type { TableColumn } from '@neural/types/table';

// 链接列自定义表单配置
export const formSchema: FormItemProps[] = [
  {
    fieldName: 'dataModel',
    label: '枚举数据',
    component: 'DataSourcePicker',
    class: 'col-span-full',
    componentProps: {},
  },
  {
    fieldName: 'statusMaps',
    label: '状态显示颜色',
    component: 'EditorTable',
    class: 'col-span-full',
    componentProps: {
      columns: async ({ values }) => {
        let options = [];
        try {
          options = ((await fetchPreviewData(values.dataModel)) as any[]) || [];
        } catch {
          options = [];
        }
        options = normalizeEnumOptions(options);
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
