import { paginatorTemplateOptions } from '@neural/data/options';
import { getObjectValueByPath, resolveField } from '@neural/shared/utils';
import type { TableColumn, TableModelValue, Field } from '@neural/types/table';
import { isObject, isString } from 'lodash-es';

const pt = {
  root: {
    style: {
      // '--p-datatable-header-border-color': 'var(--p-surface-200)',
      // '--p-datatable-header-background': 'var(--p-surface-50)',
      // '--p-datatable-header-border-width': 0,
    },
  },
  header: {
    class: 'px-2!',
  },
  tablecontainer: {
    class: 'flex-1',
  },
  emptymessagecell: {
    class: 'border-0!',
  },
  // 分页器样式调整
  pcPaginator: {
    root: {
      class: 'justify-center!',
      style: {
        '--p-paginator-nav-button-width': '32px',
        '--p-paginator-nav-button-height': '32px',
        '--p-paginator-current-page-report-font-size': '12px',
      },
    },
    pcrowperpagedropdown: {
      root: 'h-7',
      label: 'leading-none',
    },
    pcjumptopagedropdown: {
      root: 'h-7',
      label: 'leading-none',
    },
    pcjumptopageinputtext: {
      root: 'h-7',
      label: 'leading-none',
    },
  },
};

/**
 * 从表格容器模型解析出可直接绑定到 PrimeVue DataTable 的 props。
 * 只透传 DataTable 认识的字段，排除：
 * - columns：由模板用 resolveColumnProps 单独渲染
 * - emptyText：由 #empty 插槽单独消费
 * 后续新增配置（如分页）在此处转换为 DataTable 所需的 prop，而不是靠 v-bind 原样透传。
 */
export function resolveTableProps(model: TableModelValue) {
  // 分页器-位置
  const [paginatorPosition, align] = (model.paginatorPosition || 'bottom-right').split('-');
  if (align === 'left') {
    pt.pcPaginator.root.class = 'justify-start!';
  } else if (align === 'right') {
    pt.pcPaginator.root.class = 'justify-end!';
  } else {
    pt.pcPaginator.root.class = 'justify-center!';
  }
  // 分页器-模板选项：先排序，再取 paginatorTemplateOptions 中对应的 field 字段拼接
  const paginatorTemplateArr = model.paginatorTemplate?.toSorted((a, b) => a - b) || [];
  const paginatorTemplate = paginatorTemplateArr
    .map((item) => paginatorTemplateOptions.find((opt) => opt.value === item)?.field || '')
    .join(' ');
  // 分页器-自定义模板
  const currentPageReportTemplate = model.currentPageReportTemplate
    ?.map((item: Field) => {
      if (isObject(item) && item.type === 'custom') {
        return item.value;
      } else if (isString(item)) {
        return ` {${item}} `;
      } else {
        return item;
      }
    })
    .join('');

  return {
    pt,
    metaKeySelection: true,
    dataKey: 'id',
    scrollable: true,
    lazy: true,
    scrollHeight: 'flex',
    resizableColumns: true,
    columnResizeMode: 'expand',
    removableSort: true,
    size: model.size,
    showGridlines: model.showGridlines,
    stripedRows: model.stripedRows,
    paginator: model.paginator,
    rows: model.rows,
    alwaysShowPaginator: model.alwaysShowPaginator,
    pageLinkSize: model.pageLinkSize,
    rowsPerPageOptions: model.rowsPerPageOptions?.toSorted((a, b) => a - b) || [],
    paginatorPosition,
    paginatorTemplate,
    currentPageReportTemplate,
  };
}

/**
 * 从列配置数组推导 DataTable 的 selectionMode prop。
 * 互斥规则由元数据层保证（selection / multiSelection 不可共存），
 * 此处仅按优先级取第一个命中的类型。
 */
export function resolveSelectionMode(columns: readonly TableColumn[]): '' | 'single' | 'multiple' {
  if (columns.some((c) => c.type === 'selection')) return 'single';
  if (columns.some((c) => c.type === 'multiSelection')) return 'multiple';
  return '';
}

/**
 * 从数据行解析出字段原值
 */
export function resolveFieldOriginData(
  data: Record<string, any>,
  fieldArray: Field[] | string
): string | undefined {
  if (!isObject(data)) return undefined;
  const field = resolveField(fieldArray);
  if (!field) return undefined;
  // 字段可能是 'object.key.arr' 形式，按路径取嵌套值
  return getObjectValueByPath(data, field);
}

/**
 * 从配置中解析出字段前缀
 * 从 fieldArray 起始一直提取数组项是对象且 type 为 custom 的项的 value 字段
 * @param fieldArray
 */
export function resolveFieldPrefix(fieldArray: Field[] | string): string {
  const field = resolveField(fieldArray);
  // 无有效字段时，全部自定义项的文本即为前缀内容（此时后缀为空）
  if (!field) {
    if (!Array.isArray(fieldArray)) return '';
    let allCustom = '';
    for (const item of fieldArray) {
      if (isString(item)) continue;
      allCustom += item.value.trim();
    }
    return allCustom;
  }
  const fieldIndex = fieldArray.indexOf(field);
  let prefix = '';
  for (const item of fieldArray.slice(0, fieldIndex)) {
    if (isString(item)) continue;
    prefix += item.value.trim();
  }
  return prefix;
}

/**
 * 从配置中解析出字段后缀
 * 从 fieldArray 尾部一直提取数组项是对象且 type 为 custom 的项的 value 字段，提取完后再反转
 * @param fieldArray
 */
export function resolveFieldSuffix(fieldArray: Field[] | string): string {
  const field = resolveField(fieldArray);
  // 无有效字段时后缀为空，自定义文本已全部计入前缀
  if (!field) return '';
  const fieldIndex = fieldArray.indexOf(field);
  let suffix = '';
  for (const item of fieldArray.slice(fieldIndex)) {
    if (isString(item)) continue;
    suffix += item.value.trim();
  }
  return suffix;
}
