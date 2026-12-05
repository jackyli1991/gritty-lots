import { registerTableColumn } from '@neural/data/table';

import ImageColumn from './index.vue';

// 图片列
registerTableColumn({
  type: 'image',
  title: '图片',
  single: false,
  icon: 'Image',
  isData: true,
  component: ImageColumn,
});
