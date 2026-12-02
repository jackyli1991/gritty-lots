import TableCellMultiFields from '@neural/core/attrs/container/table-cell-multi-fields.vue';
import dataModel from '@neural/core/models/dataModel';
import { registerTableColumn } from '@neural/core/tools/registerTableColumn';
import { createMultiFieldLayout } from '@neural/data/table';
import { normalizeEnumOptions } from '@neural/render/utils/common';
import { useDataSourceStore } from '@neural/store/dataSource';
import type { TableColumn } from '@neural/types/table';
// import { h } from 'vue';
// import Tag from 'primevue/tag';

import ColorColumn from './cells/color.vue';
import ImageColumn from './cells/image.vue';
import LinkColumn from './cells/link.vue';
import MultiFieldColumn from './cells/multiFields.vue';
import MultiTagColumn from './cells/multiTag.vue';
import ProgressColumn from './cells/progress.vue';
import StatusColumn from './cells/status.vue';
import TagColumn from './cells/tag.vue';
import TextColumn from './cells/text.vue';

// 内置数据列通过统一注册入口落地

// 文本列
registerTableColumn(
  { type: 'text', title: '文本', single: false, icon: 'Type', isData: true, component: TextColumn },
  [
    {
      fieldName: 'rows',
      label: '最多显示行数',
      component: 'InputNumber',
      componentProps: { min: 1 },
      tips: '最多显示的行数，超出时省略号显示',
    },
  ],
  {
    rows: 1,
  }
);

// 标签列
registerTableColumn(
  { type: 'tag', title: '标签', single: false, icon: 'Tag', isData: true, component: TagColumn },
  [
    {
      fieldName: 'dataModel',
      label: '枚举数据',
      component: 'DataSourcePicker',
      class: 'col-span-full',
      componentProps: {},
    },
    {
      fieldName: 'severityMaps',
      label: '枚举显示标签类型',
      component: 'EditorTable',
      class: 'col-span-full',
      componentProps: {
        columns: async ({ values }) => {
          const PREVIEW_ORIGIN_ID = '__data-source-preview__';
          const dataSourceStore = useDataSourceStore();
          let options = [];
          try {
            await dataSourceStore.fetchDataByModel(PREVIEW_ORIGIN_ID, values.dataModel);
            options =
              (await dataSourceStore.applyDataByModel(PREVIEW_ORIGIN_ID, values.dataModel)) || [];
          } catch {
            options = [];
          }
          options = normalizeEnumOptions(options);
          return [
            {
              field: 'value',
              title: '枚举值',
              type: 'text',
              align: 'center',
              width: 100,
              // editorTable组件内部自定义处理
              // renderComponent: ({ row, column }: { row: Record<string, any>; column: TableColumn }) => {
              //   const value = row[column.field as string];
              //   const option = options.find((m) => m.value === value);
              //   return h('div', {}, option ? `${option?.label || ''}(${value})` : '点击编辑');
              // },
              editConfig: {
                enable: true,
                component: 'Select',
                fluid: true,
                placeholder: '请选择枚举值',
                options,
                optionLabel: 'label',
                optionValue: 'value',
              },
            },
            {
              field: 'severity',
              title: '标签类型',
              type: 'text',
              align: 'center',
              width: 100,
              // editorTable组件内部自定义处理
              // renderComponent: ({ row, column }: { row: Record<string, any>; column: TableColumn }) => {
              //   const value = row[column.field as string];
              //   return h(Tag, { severity: value || 'info' }, value || '点击编辑');
              // },
              editConfig: {
                enable: true,
                component: 'TagTypes',
                class: 'col-span-full',
                componentProps: {},
              },
            },
          ] as Omit<TableColumn, 'id'>[];
        },
      },
      tips: '配置枚举值要显示的标签类型',
    },
    {
      fieldName: 'defaultSeverity',
      label: '默认标签类型',
      component: 'TagTypes',
      class: 'col-span-full',
      componentProps: {},
      tips: '在枚举数据没有指定标签类型时，使用此类型',
    },
  ],
  {
    defaultSeverity: 'info',
    severityMaps: [],
    dataModel: {
      ...dataModel.model,
    },
  }
);

// 多标签列
registerTableColumn(
  {
    type: 'multiTag',
    title: '多标签',
    single: false,
    icon: 'Tags',
    isData: true,
    component: MultiTagColumn,
  },
  [
    {
      fieldName: 'dataModel',
      label: '枚举数据',
      component: 'DataSourcePicker',
      class: 'col-span-full',
      componentProps: {},
    },
    {
      fieldName: 'severityMaps',
      label: '枚举显示标签类型',
      component: 'EditorTable',
      class: 'col-span-full',
      componentProps: {
        columns: async ({ values }) => {
          const PREVIEW_ORIGIN_ID = '__data-source-preview__';
          const dataSourceStore = useDataSourceStore();
          let options = [];
          try {
            await dataSourceStore.fetchDataByModel(PREVIEW_ORIGIN_ID, values.dataModel);
            options =
              (await dataSourceStore.applyDataByModel(PREVIEW_ORIGIN_ID, values.dataModel)) || [];
          } catch {
            options = [];
          }
          return [
            {
              field: 'value',
              title: '枚举值',
              type: 'text',
              align: 'center',
              width: 100,
              editConfig: {
                enable: true,
                component: 'Select',
                fluid: true,
                placeholder: '请选择枚举值',
                options: normalizeEnumOptions(options),
                optionLabel: 'label',
                optionValue: 'value',
              },
            },
            {
              field: 'severity',
              title: '标签类型',
              type: 'text',
              align: 'center',
              width: 100,
              editConfig: {
                enable: true,
                component: 'TagTypes',
                class: 'col-span-full',
                componentProps: {},
              },
            },
          ] as Omit<TableColumn, 'id'>[];
        },
      },
      tips: '配置枚举值要显示的标签类型',
    },
    {
      fieldName: 'defaultSeverity',
      label: '默认标签类型',
      component: 'TagTypes',
      class: 'col-span-full',
      componentProps: {},
      tips: '在枚举数据没有指定标签类型时，使用此类型',
    },
    {
      fieldName: 'maxTags',
      label: '最大显示数量',
      component: 'InputNumber',
      class: 'col-span-1',
      componentProps: { min: 1 },
      tips: '最多显示的标签数量，超出时+n显示',
    },
  ],
  {
    maxTags: 2,
    defaultSeverity: 'info',
    severityMaps: [],
    dataModel: {
      ...dataModel.model,
    },
  }
);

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

// 状态列
registerTableColumn(
  {
    type: 'status',
    title: '状态',
    single: false,
    icon: 'CircleDot',
    isData: true,
    component: StatusColumn,
  },
  [
    {
      fieldName: 'dataModel',
      label: '枚举数据',
      component: 'DataSourcePicker',
      class: 'col-span-full',
      componentProps: {},
    },
    {
      fieldName: 'statusMaps',
      label: '状态显示颜色',
      component: 'EditorTable',
      class: 'col-span-full',
      componentProps: {
        columns: async ({ values }) => {
          const PREVIEW_ORIGIN_ID = '__data-source-preview__';
          const dataSourceStore = useDataSourceStore();
          let options = [];
          try {
            await dataSourceStore.fetchDataByModel(PREVIEW_ORIGIN_ID, values.dataModel);
            options =
              (await dataSourceStore.applyDataByModel(PREVIEW_ORIGIN_ID, values.dataModel)) || [];
          } catch {
            options = [];
          }
          options = normalizeEnumOptions(options);
          return [
            {
              field: 'value',
              title: '枚举值',
              type: 'text',
              align: 'center',
              width: 100,
              editConfig: {
                enable: true,
                component: 'Select',
                fluid: true,
                placeholder: '请选择枚举值',
                options,
                optionLabel: 'label',
                optionValue: 'value',
              },
            },
            {
              field: 'color',
              title: '颜色',
              type: 'color',
              align: 'center',
              width: 100,
              editConfig: {
                enable: true,
                component: 'ColorPicker',
              },
            },
            {
              field: 'animation',
              title: '动画',
              type: 'text',
              align: 'center',
              width: 100,
              editConfig: {
                enable: true,
                component: 'ToggleSwitch',
                class: 'col-span-full',
                componentProps: {
                  fluid: true,
                },
              },
            },
          ] as Omit<TableColumn, 'id'>[];
        },
      },
      tips: '配置状态值对应的颜色和动画效果',
    },
  ],
  {
    dataModel: {
      ...dataModel.model,
    },
    statusMaps: [],
  }
);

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

// 进度条列
registerTableColumn(
  {
    type: 'progress',
    title: '进度条',
    single: false,
    icon: 'Percent',
    isData: true,
    component: ProgressColumn,
  },
  [
    {
      fieldName: 'showValue',
      label: '显示百分比',
      component: 'ToggleSwitch',
      componentProps: {},
      tips: '开启后在进度条上显示百分比文本',
    },
    {
      fieldName: 'barHeight',
      label: '进度条高度(px)',
      component: 'InputNumber',
      componentProps: { min: 6, max: 28 },
    },
    {
      fieldName: 'processColors',
      label: '进度条颜色配置',
      component: 'EditorTable',
      class: 'col-span-full',
      componentProps: {
        columns: [
          {
            field: 'value',
            title: '阈值(小于等于时显示对应颜色)',
            type: 'text',
            align: 'center',
            width: 100,
            editConfig: {
              enable: true,
              component: 'InputNumber',
              fluid: true,
              min: 0,
              max: 100,
              showButtons: true,
              placeholder: '请输入阈值，范围0-100',
            },
          },
          {
            field: 'color',
            title: '颜色',
            type: 'color',
            align: 'center',
            width: 100,
            editConfig: {
              enable: true,
              component: 'ColorPicker',
            },
          },
        ] as Omit<TableColumn, 'id'>[],
      },
      tips: '配置进度条的颜色，小于等于阈值显示对应的颜色，以第一个匹配的阈值为准',
    },
  ],
  {
    showValue: true,
    barHeight: 16,
    processColors: [],
  }
);

// 颜色列
registerTableColumn(
  {
    type: 'color',
    title: '颜色',
    single: false,
    icon: 'Palette',
    isData: true,
    component: ColorColumn,
  },
  [
    {
      fieldName: 'showColorValue',
      label: '显示颜色值',
      component: 'ToggleSwitch',
      componentProps: {},
      tips: '关闭后仅显示颜色块，不显示颜色文本',
    },
  ],
  {
    showColorValue: true,
  }
);

// 多字段列
registerTableColumn(
  {
    type: 'multiFields',
    title: '多字段合并显示',
    single: false,
    icon: 'Columns',
    isData: true,
    component: MultiFieldColumn,
  },
  [
    {
      fieldName: 'fields',
      label: '字段布局及配置',
      renderComponent: TableCellMultiFields,
      class: 'col-span-full',
      componentProps: {},
    },
  ],
  {
    fields: createMultiFieldLayout(),
  }
);
