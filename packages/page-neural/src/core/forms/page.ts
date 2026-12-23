import type { FormItemProps } from '@neural/components/form';
import { getFormSchema, getFormModel } from '@neural/core/models';
import { generateId } from '@neural/core/utils';
import { nodeTypes } from '@neural/data/const';
import { dataModel } from '@neural/data/dataModel';
import { DATA_MODEL_MODE_OPTIONS } from '@neural/data/options';
import { usePageNeuralStore } from '@neural/store';
import type { DataModelOptions } from '@neural/types';
import type { Page, PageProps } from '@neural/types';
import { merge, omit, assign } from 'lodash-es';
import Tag from 'primevue/tag';
import { h } from 'vue';
import { z } from 'zod';

const fieldSetMaps: string[] = [
  'backgroundModel', // 背景模型
];

interface DataSourceListItem {
  mode: string;
  sourceId: string;
  customJson?: string;
  params?: Record<string, any>;
}

// 表单项
const schema: FormItemProps[] = [
  {
    label: '名称',
    fieldName: 'name',
    component: 'Input',
    class: 'col-span-1',
    componentProps: {
      maxlength: 20,
      placeholder: '页面名称',
    },
    help: [],
    required: true,
    tips: '',
  },
  {
    label: '描述',
    fieldName: 'description',
    component: 'Input',
    class: 'col-span-1',
    componentProps: {
      maxlength: 50,
      placeholder: '简要描述页面功能',
    },
    help: [],
    required: false,
    tips: '',
  },
  {
    fieldName: 'dataSourceList',
    label: '数据源配置',
    component: 'EditorTable',
    class: 'col-span-full',
    componentProps: {
      columns: [
        {
          title: '类型',
          field: 'mode',
          type: 'text',
          align: 'center',
          width: 60,
          editConfig: {
            component: 'Select',
            options: DATA_MODEL_MODE_OPTIONS,
          },
        },
        {
          title: '数据源',
          field: 'sourceId',
          type: 'Input',
          align: 'center',
          renderComponent: ({ row }: { row: DataSourceListItem }) => {
            const pageNeuralStore = usePageNeuralStore();
            const dataSource = pageNeuralStore.dataSources.find((item) => item.id === row.sourceId);
            const { type, name } = dataSource || {};
            switch (row.mode) {
              case 'source':
                return h('div', { class: 'flex items-center justify-center gap-1' }, [
                  h(Tag, {}, { default: () => type || '' }),
                  h('span', {}, name || ''),
                ]);
              case 'custom':
                return h('div', {}, [
                  h('span', { class: 'truncate inline-block w-full' }, row.customJson),
                ]);
              default:
                return null;
            }
          },
          width: 100,
        },
        {
          title: '自定义参数',
          field: 'params',
          type: 'text',
          align: 'center',
          width: 100,
        },
        {
          title: '立即调用',
          field: 'immediate',
          type: 'checkbox',
          align: 'center',
          width: 60,
          editConfig: {
            enable: true,
            component: 'ToggleSwitch',
            componentProps: {
              label: '立即调用',
            },
          },
        },
      ],
      customAddRow: async (context, { rows }) => {
        // console.log(context, rows);
        return new Promise((resolve) => {
          context.openModal?.({
            key: 'pageDataModel',
            props: {
              dataModel: { ...dataModel },
            },
            formConfig: {
              onSubmit: async (data) => {
                const dModel: DataModelOptions = data.dataModel;
                const hasSourceId =
                  dModel.mode === 'source' &&
                  rows.some((item: DataSourceListItem) => item.sourceId === dModel.sourceId);
                if (hasSourceId) {
                  context.neuralToast({
                    summary: '数据源已存在',
                    severity: 'error',
                  });
                  return;
                }
                // 自定义数据源手动生成唯一id，保证可多次添加，不会提示数据源已存在
                if (dModel.mode === 'custom') {
                  dModel.sourceId = generateId('customData');
                }
                resolve(assign(omit(dModel, ['responseField']), { immediate: false })); // 排除responseField字段
              },
            },
          });
        });
      },
    },
    tips: h('div', { class: 'flex flex-col gap-1' }, [
      h(
        'p',
        {},
        '1、该页面下的所有容器、组件均可通过@page共享此处的数据源。仅对当前页面生效，不会对子页面生效；'
      ),
      h('p', {}, '2、立即调用开启时，数据源会在页面加载完成后立即调用（仅对数据源为http生效）；'),
      h('p', {}, '3、此处不予添加响应字段路径，在实际引用时可灵活配置需要解析的字段路径。'),
    ]),
  },
  ...getFormSchema(fieldSetMaps),
];

const rules = z.object({
  name: z.string('页面名称不能为空').min(1),
  // description: z.string().min(1, '页面描述'),
});

export default {
  // 表单配置
  formConfig: {
    schema,
    rules,
    columns: 2,
    autoComplete: false,
    submitText: '保存',
  },
  // 弹窗配置
  modalConfig: {
    header: '页面配置',
    class: 'w-1/2',
    component: 'dialog',
  },
};

/**
 * 生成页面
 * @param id  容器id
 * @param name  容器名称
 * @param subType  容器子类型
 * @param parentId  容器父id
 * @param props  容器属性
 * @returns
 */
export function createPage({
  id,
  name,
  props,
}: {
  id?: string;
  name?: string;
  deletable?: boolean;
  props?: Page['props'];
}): Page {
  return {
    id: id || generateId(nodeTypes.page),
    name: name || '',
    type: nodeTypes.page,
    description: '',
    layoutLock: false,
    isRoot: false,
    layoutId: '',
    props: merge(
      {
        dataSourceList: [],
      },
      getFormModel(fieldSetMaps),
      props || {}
    ) as unknown as PageProps,
  };
}
