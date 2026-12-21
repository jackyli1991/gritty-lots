import type { FormItemProps } from '@neural/components/form';
import { COLUMN_FORM_SCHEMA, COLUMN_DEFAULTS } from '@neural/core/tableCells/register';
import { generateId } from '@neural/core/utils';
import { nodeTypes } from '@neural/data/const';
import { ALIGN_OPTIONS, FIXED_OPTIONS } from '@neural/data/options';
import { ALL_TYPE_VALUES, TABLE_COLUMN_TYPE_LABEL } from '@neural/data/table';
import { resolvePartialPrefix, readCachedDataByPrefix } from '@neural/shared/query';
import { usePageNeuralStore } from '@neural/store';
import type { DataModelOptions } from '@neural/types';
import type { TableColumn, TableColumnType } from '@neural/types/table';
import { cloneDeep } from 'lodash-es';

export const tableColumnSchema: FormItemProps[] = [
  {
    fieldName: 'title',
    label: '标题',
    component: 'Input',
    componentProps: { placeholder: '列标题' },
  },
  {
    fieldName: 'type',
    label: '类型',
    component: 'Select',
    componentProps: {},
    // componentProps: {
    //   optionDisabled: (option: { disabled: boolean }) => option.disabled,
    //   options: ALL_TYPE_VALUES.map((type) => ({
    //     label: TABLE_COLUMN_TYPE_LABEL[type],
    //     value: type,
    //     // 允许切换到当前列自身的类型；其余类型若被阻塞（单例或互斥）则禁用
    //     disabled: blockedTypes.has(type) && type !== activeType,
    //   })),
    // },
  },
  {
    fieldName: 'field',
    label: '字段',
    component: 'FieldsSelect', // 字段选择组件
    componentProps: {
      placeholder: '绑定字段',
      selectionMode: 'single', // 只能选择一个字段
      customOption: true, // 允许添加自定义内容
      // filter: true,
      // filterInputAutoFocus: true,
      data: async () => {
        const activeContainer = usePageNeuralStore().selectedContainer;
        const model = activeContainer?.props?.dataModel as DataModelOptions | undefined;
        if (!model || !activeContainer) {
          return {};
        }
        let data: Record<string, any> | undefined = {};
        const prefix = resolvePartialPrefix(activeContainer.id, model);
        if (prefix) {
          const cached = readCachedDataByPrefix(prefix, model?.responseField);
          if (cached !== null) data = cached;
        }

        // 传入数组项用于获取字段
        return Array.isArray(data) && data.length > 0 ? data[0] : {};
      },
    },
    dependencies: {
      trigger: ['type'],
      resolve: ({ values }: { values: Record<string, any> }) => ({
        disabled: values.type === 'multiFields',
      }),
    },
  },
  {
    fieldName: 'width',
    label: '宽度',
    component: 'InputNumber',
    componentProps: {
      min: 0,
      placeholder: '自适应',
      suffix: 'px',
    },
  },
  {
    fieldName: 'align',
    label: '对齐',
    component: 'Select',
    componentProps: {
      options: ALIGN_OPTIONS,
    },
  },
  {
    fieldName: 'fixed',
    label: '固定',
    component: 'Select',
    componentProps: {
      options: FIXED_OPTIONS,
      showClear: true,
    },
  },
  {
    fieldName: 'tips',
    label: '列提示',
    component: 'Input',
    componentProps: { placeholder: '配置表头提示信息' },
  },
  {
    fieldName: 'sortable',
    label: '可排序',
    component: 'ToggleSwitch',
    componentProps: {},
  },
  {
    fieldName: 'hide',
    label: '隐藏',
    component: 'ToggleSwitch',
    componentProps: {},
    tips: '隐藏后该列将不会在表格中显示',
  },
];

/**
 * 列配置表单 schema 工厂。
 * 实时计算部分（阻塞状态、当前选中类型）由调用方传入，保持 schema 本身为纯函数。
 */
export function getColumnSchema(params: {
  /** 当前被阻塞的列类型集合（单例占用 + 互斥组占用） */
  blockedTypes: ReadonlySet<TableColumnType>;
  /** 当前正在编辑的列类型（允许切换到自身） */
  activeType?: TableColumnType | null;
}): FormItemProps[] {
  const { blockedTypes, activeType } = params;

  const tableColumnSchemaCopy = cloneDeep(tableColumnSchema);
  // 动态计算类型选项
  const typeSchema = tableColumnSchemaCopy.find((item) => item.fieldName === 'type');
  typeSchema!.componentProps = {
    optionDisabled: (_context, option: { disabled: boolean }) => option.disabled,
    options: ALL_TYPE_VALUES.map((type) => ({
      label: TABLE_COLUMN_TYPE_LABEL[type],
      value: type,
      // 允许切换到当前列自身的类型；其余类型若被阻塞（单例或互斥）则禁用
      disabled: blockedTypes.has(type) && type !== activeType,
    })),
  };

  // 合并当前列类型追加的表单项
  const extraSchema = activeType ? (COLUMN_FORM_SCHEMA.get(activeType) ?? []) : [];
  return [...tableColumnSchemaCopy, ...extraSchema];
}

/** 构造表格列默认值，合并该类型注册的默认配置 */
export function createTableColumn(type: TableColumnType): TableColumn {
  const defaults = { ...COLUMN_DEFAULTS.get(type) };
  // id / type 由创建过程决定，不允许被默认值覆盖
  delete defaults.id;
  delete defaults.type;
  return {
    id: generateId(nodeTypes.column),
    type,
    title: TABLE_COLUMN_TYPE_LABEL[type],
    field: [],
    width: 200,
    align: 'left',
    fixed: null,
    sortable: false,
    hide: false,
    ...defaults,
  };
}

// 用于 FormItemProps / FormItemProps[] 的类型占位，避免上层必须自行引入
export type { FormItemProps };
