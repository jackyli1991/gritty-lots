import { registerTableColumn } from '@neural/core/tools/registerTableColumn';
import type { TableColumn } from '@neural/types/table';

import ProgressColumn from './index.vue';

// 进度条列
registerTableColumn(
  {
    type: 'progress',
    title: '进度条',
    single: false,
    icon: 'Percent',
    isData: true,
    component: ProgressColumn,
  },
  [
    {
      fieldName: 'showValue',
      label: '显示百分比',
      component: 'ToggleSwitch',
      componentProps: {},
      tips: '开启后在进度条上显示百分比文本',
    },
    {
      fieldName: 'barHeight',
      label: '进度条高度(px)',
      component: 'InputNumber',
      componentProps: { min: 6, max: 28 },
    },
    {
      fieldName: 'processColors',
      label: '进度条颜色配置',
      component: 'EditorTable',
      class: 'col-span-full',
      componentProps: {
        columns: [
          {
            field: 'value',
            title: '阈值(小于等于时显示对应颜色)',
            type: 'text',
            align: 'center',
            width: 100,
            editConfig: {
              enable: true,
              component: 'InputNumber',
              fluid: true,
              min: 0,
              max: 100,
              showButtons: true,
              placeholder: '请输入阈值，范围0-100',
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
        ] as Omit<TableColumn, 'id'>[],
      },
      tips: '配置进度条的颜色，小于等于阈值显示对应的颜色，以第一个匹配的阈值为准',
    },
  ],
  {
    showValue: true,
    barHeight: 16,
    processColors: [],
  }
);
