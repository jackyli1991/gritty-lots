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
    fieldName: 'severityMaps',
    label: '枚举显示标签类型',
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
            // editorTable组件内部自定义处理
            // renderComponent: ({ row, column }: { row: Record<string, any>; column: TableColumn }) => {
            //   const value = row[column.field as string];
            //   const option = options.find((m) => m.value === value);
            //   return h('div', {}, option ? `${option?.label || ''}(${value})` : '点击编辑');
            // },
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
            field: 'severity',
            title: '标签类型',
            type: 'text',
            align: 'center',
            width: 100,
            // editorTable组件内部自定义处理
            // renderComponent: ({ row, column }: { row: Record<string, any>; column: TableColumn }) => {
            //   const value = row[column.field as string];
            //   return h(Tag, { severity: value || 'info' }, value || '点击编辑');
            // },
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
];

// 表单默认值
export const defaultValue: Record<string, unknown> = {
  defaultSeverity: 'info',
  severityMaps: [],
  dataModel: {
    ...dataModel,
  },
};
