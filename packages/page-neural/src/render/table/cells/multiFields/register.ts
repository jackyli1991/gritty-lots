import TableCellMultiFields from '@neural/core/attrs/container/table-cell-multi-fields.vue';
import { registerTableColumn } from '@neural/core/tools/registerTableColumn';
import { createMultiFieldLayout } from '@neural/data/table';

import MultiFieldColumn from './index.vue';

// 多字段列
registerTableColumn(
  {
    type: 'multiFields',
    title: '多字段合并显示',
    single: false,
    icon: 'Columns',
    isData: true,
    component: MultiFieldColumn,
  },
  [
    {
      fieldName: 'fields',
      label: '字段布局及配置',
      renderComponent: TableCellMultiFields,
      class: 'col-span-full',
      componentProps: {},
    },
  ],
  {
    fields: createMultiFieldLayout(),
  }
);
