import dataModel from '@neural/core/models/dataModel';
import { registerTableColumn } from '@neural/core/tools/registerTableColumn';
import { normalizeEnumOptions } from '@neural/render/utils/common';
import { useDataSourceStore } from '@neural/store/dataSource';
import type { TableColumn } from '@neural/types/table';

import TagColumn from './index.vue';

// 标签列
registerTableColumn(
  { type: 'tag', title: '标签', single: false, icon: 'Tag', isData: true, component: TagColumn },
  [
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
          const PREVIEW_ORIGIN_ID = '__data-source-preview__';
          const dataSourceStore = useDataSourceStore();
          let options = [];
          try {
            await dataSourceStore.fetchDataByModel(PREVIEW_ORIGIN_ID, values.dataModel);
            options =
              (await dataSourceStore.applyDataByModel(PREVIEW_ORIGIN_ID, values.dataModel)) || [];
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
      class: 'col-span-full',
      componentProps: {},
      tips: '在枚举数据没有指定标签类型时，使用此类型',
    },
  ],
  {
    defaultSeverity: 'info',
    severityMaps: [],
    dataModel: {
      ...dataModel.model,
    },
  }
);
