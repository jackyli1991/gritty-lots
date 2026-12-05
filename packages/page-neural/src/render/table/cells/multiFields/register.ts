import { registerTableColumn } from '@neural/data/table';

import MultiFieldColumn from './index.vue';

// 多字段列
registerTableColumn({
  type: 'multiFields',
  title: '多字段合并显示',
  single: false,
  icon: 'Columns',
  isData: true,
  component: MultiFieldColumn,
});
