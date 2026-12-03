import { registerTableColumn } from '@neural/core/tools/registerTableColumn';

import ColorColumn from './index.vue';

// 颜色列
registerTableColumn(
  {
    type: 'color',
    title: '颜色',
    single: false,
    icon: 'Palette',
    isData: true,
    component: ColorColumn,
  },
  [
    {
      fieldName: 'showColorValue',
      label: '显示颜色值',
      component: 'ToggleSwitch',
      componentProps: {},
      tips: '关闭后仅显示颜色块，不显示颜色文本',
    },
  ],
  {
    showColorValue: true,
  }
);
