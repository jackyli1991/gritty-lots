import { registerTableColumn } from '@neural/core/tools/registerTableColumn';

import ImageColumn from './index.vue';

// 图片列
registerTableColumn(
  {
    type: 'image',
    title: '图片',
    single: false,
    icon: 'Image',
    isData: true,
    component: ImageColumn,
  },
  [
    {
      fieldName: 'imageSize',
      label: '图片大小',
      component: 'InputNumber',
      componentProps: { suffix: 'px', min: 10 },
    },
    {
      fieldName: 'imageBorderRadius',
      label: '圆角半径',
      component: 'InputNumber',
      componentProps: { suffix: 'px', min: 0 },
    },
  ],
  {
    imageSize: 28,
    imageBorderRadius: 6,
  }
);
