import { registerTableColumn } from '@neural/data/table';

import TagColumn from './index.vue';

// 标签列
registerTableColumn({
  type: 'tag',
  title: '标签',
  single: false,
  icon: 'Tag',
  isData: true,
  component: TagColumn,
});
