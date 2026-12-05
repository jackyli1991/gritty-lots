import { registerTableColumn } from '@neural/data/table';

import LinkColumn from './index.vue';

// 链接列
registerTableColumn({
  type: 'link',
  title: '链接',
  single: false,
  icon: 'Link2',
  isData: true,
  component: LinkColumn,
});
