import type { FormItemProps } from '@neural/components/form';
import type { OpenModal } from '@neural/composables/userModal';
// import requestFormConfig from '@neural/core/forms/request';
import { createRequest } from '@neural/core/forms/request';
import { generateId } from '@neural/core/utils';
import { nodeTypes } from '@neural/data/const';
import { dataModel } from '@neural/data/dataModel';
import { usePageNeuralStore } from '@neural/store';
import type { DataSource } from '@neural/types';
import Button from 'primevue/button';
import { h, inject } from 'vue';

// 类型定义已迁移至 @neural/types，此处仅保留表单与默认值配置

/** 添加数据源 */
function handleAddDataSource(openModal: OpenModal | null) {
  const requestForm = createRequest();
  openModal?.({
    key: 'request',
    props: requestForm,
    formConfig: {
      submitText: '新增',
      onSubmit: (data: DataSource) => {
        const dataSource: DataSource = {
          id: generateId(nodeTypes.data),
          ...data,
        };
        usePageNeuralStore().addDataSource(dataSource);
      },
    },
  });
}

// 打开数据源弹窗
function openDataSourceModal(openModal: OpenModal | null) {
  openModal?.({
    key: 'database',
    props: {},
    nodeData: {},
  });
}

/**
 * 数据源提示：tips 使用渲染函数，才能在组件渲染上下文中执行 inject
 * 拿到 core/index.vue 通过 provide('neural-modal') 注入的 openModal
 */
function dataSourceTips(slotScope: any) {
  const openModal = inject<OpenModal | null>('neural-modal', null);
  const mode = slotScope.field.value.mode;
  if (mode === 'reference')
    return h('div', { class: 'flex flex-col gap-1' }, [
      h('div', {}, '1、@page 使用当前页面的数据，@current 使用所在容器/组件的数据；'),
      h('div', {}, '2、可自定义数据字段responseField，使用引用源的部分数据。'),
    ]);
  if (mode === 'custom') return h('div', {}, '自定义模式，需要手动维护 JSON 数据。');
  return h('div', {}, [
    h('span', {}, '选择'),
    h(
      Button,
      {
        security: 'primary',
        variant: 'text',
        size: 'small',
        onClick: () => openDataSourceModal(openModal),
      },
      { default: () => '已有的数据源' }
    ),
    h('span', {}, '。如果没有，请先'),
    h(
      Button,
      {
        security: 'primary',
        variant: 'text',
        size: 'small',
        onClick: () => handleAddDataSource(openModal),
      },
      { default: () => '添加' }
    ),
  ]);
}

function getForm(options: Record<string, any>): FormItemProps {
  const { referenceScopes, enableResponseField, ...formOptions } = options;
  const componentProps: Record<string, any> = referenceScopes ? { referenceScopes } : {};
  componentProps.enableResponseField = enableResponseField ?? true;
  return {
    label: '数据源',
    formGroup: true,
    component: 'Fieldset',
    icon: 'Database',
    children: [
      {
        label: '',
        showLabel: false,
        fieldName: 'dataModel',
        component: 'DataSourcePicker',
        class: 'col-span-full',
        componentProps,
        help: [],
        tips: dataSourceTips,
        ...formOptions,
      },
    ],
  };
}

export default {
  getForm,
  model: dataModel,
};
