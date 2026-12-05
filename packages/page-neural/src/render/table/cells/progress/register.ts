import { registerTableColumn } from '@neural/data/table';

import ProgressColumn from './index.vue';

// 进度条列
registerTableColumn({
  type: 'progress',
  title: '进度条',
  single: false,
  icon: 'Percent',
  isData: true,
  component: ProgressColumn,
});
