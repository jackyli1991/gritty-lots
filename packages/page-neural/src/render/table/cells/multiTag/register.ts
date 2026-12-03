import dataModel from '@neural/core/models/dataModel';
import { registerTableColumn } from '@neural/core/tools/registerTableColumn';
import { normalizeEnumOptions } from '@neural/render/utils/common';
import { useDataSourceStore } from '@neural/store/dataSource';
import type { TableColumn } from '@neural/types/table';

import MultiTagColumn from './index.vue';

// 多标签列
registerTableColumn(
  {
    type: 'multiTag',
    title: '多标签',
    single: false,
    icon: 'Tags',
    isData: true,
    component: MultiTagColumn,
  },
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
      class: 'col-span-full',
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
  ],
  {
    maxTags: 2,
    defaultSeverity: 'info',
    severityMaps: [],
    dataModel: {
      ...dataModel.model,
    },
  }
);
