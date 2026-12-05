import { registerTableColumn } from '@neural/data/table';

import MultiTagColumn from './index.vue';

// 多标签列
registerTableColumn({
  type: 'multiTag',
  title: '多标签',
  single: false,
  icon: 'Tags',
  isData: true,
  component: MultiTagColumn,
});
