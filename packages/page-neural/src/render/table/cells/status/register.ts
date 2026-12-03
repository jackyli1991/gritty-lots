import dataModel from '@neural/core/models/dataModel';
import { registerTableColumn } from '@neural/core/tools/registerTableColumn';
import { normalizeEnumOptions } from '@neural/render/utils/common';
import { useDataSourceStore } from '@neural/store/dataSource';
import type { TableColumn } from '@neural/types/table';

import StatusColumn from './index.vue';

// 状态列
registerTableColumn(
  {
    type: 'status',
    title: '状态',
    single: false,
    icon: 'CircleDot',
    isData: true,
    component: StatusColumn,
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
      fieldName: 'statusMaps',
      label: '状态显示颜色',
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
  ],
  {
    dataModel: {
      ...dataModel.model,
    },
    statusMaps: [],
  }
);
