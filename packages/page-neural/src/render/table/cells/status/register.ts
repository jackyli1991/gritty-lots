import { registerTableColumn } from '@neural/data/table';

import StatusColumn from './index.vue';

// 状态列
registerTableColumn({
  type: 'status',
  title: '状态',
  single: false,
  icon: 'CircleDot',
  isData: true,
  component: StatusColumn,
});
