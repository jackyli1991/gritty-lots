import { registerTableColumn } from '@neural/core/tools/registerTableColumn';

import TextColumn from './index.vue';

// 文本列
registerTableColumn(
  { type: 'text', title: '文本', single: false, icon: 'Type', isData: true, component: TextColumn },
  [
    {
      fieldName: 'rows',
      label: '最多显示行数',
      component: 'InputNumber',
      componentProps: { min: 1 },
      tips: '最多显示的行数，超出时省略号显示',
    },
  ],
  {
    rows: 1,
  }
);
