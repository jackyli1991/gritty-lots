import { registerTableColumn } from '@neural/core/tools/registerTableColumn';

import LinkColumn from './index.vue';

// 链接列
registerTableColumn(
  {
    type: 'link',
    title: '链接',
    single: false,
    icon: 'Link2',
    isData: true,
    component: LinkColumn,
  },
  [
    {
      fieldName: 'linkText',
      label: '链接文本',
      component: 'Input',
      componentProps: { placeholder: '自定义链接文本', maxLength: 20 },
    },
  ],
  {
    linkText: '点击查看',
  }
);
