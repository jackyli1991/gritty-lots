import { registerTableColumn } from '@neural/data/table';

import TextColumn from './index.vue';

// 文本列
registerTableColumn({
  type: 'text',
  title: '文本',
  single: false,
  icon: 'Type',
  isData: true,
  component: TextColumn,
});
