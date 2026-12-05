import { registerTableColumn } from '@neural/data/table';

import ColorColumn from './index.vue';

// 颜色列
registerTableColumn({
  type: 'color',
  title: '颜色',
  single: false,
  icon: 'Palette',
  isData: true,
  component: ColorColumn,
});
