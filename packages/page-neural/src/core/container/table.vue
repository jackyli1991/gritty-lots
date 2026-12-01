<!--
表格容器
基于 PrimeVue DataTable 的基座，列由配置动态渲染
@props id?: string
-->
<script setup lang="ts">
  import { useData } from '@neural/composables/useData';
  import { columnsHasDataModel } from '@neural/core/forms/table-column';
  import { getColumnMeta, isDataColumn } from '@neural/data/table';
  import ActionColumn from '@neural/render/table/cells/action.vue';
  import {
    resolveColumnProps,
    resolveSelectionMode,
    resolveTableProps,
    resolveFieldOriginData,
    resolveFieldPrefix,
    resolveFieldSuffix,
  } from '@neural/render/utils/table';
  import { useDataSourceStore } from '@neural/store/dataSource';
  import type { Container } from '@neural/types';
  import type { TableColumn, TableColumnRender, TableModelValue } from '@neural/types/table';
  import Column from 'primevue/column';
  import DataTable from 'primevue/datatable';
  import type { DataTablePageEvent } from 'primevue/datatable';
  import { computed, provide, ref, watch } from 'vue';

  defineOptions({
    name: 'PageTableContainer',
  });

  interface ContainerProps {
    container: Container;
  }

  const props = defineProps<ContainerProps>();

  const dataSourceStore = useDataSourceStore();

  /** 容器级配置（列 / 空文案 / 选择模式 等） */
  const containerModel = computed<TableModelValue>(
    () => (props.container?.props.containerModel as TableModelValue) || ({} as TableModelValue)
  );

  const pageField = computed(() => containerModel.value.pageField || 'page');
  const pageSizeField = computed(() => containerModel.value.pageSizeField || 'pageSize');
  const totalField = computed(() => containerModel.value.totalField || 'total');
  const rows = computed(() => containerModel.value.rows || 10);
  const pageStartWith = computed(() => containerModel.value.pageStartWith || 0);

  /** 总记录数 */
  const totalRecords = computed<number>(() => {
    if (!totalField.value) return 0;
    return getExtraFieldData(totalField.value) ?? 0;
  });

  const { data, loading, getExtraFieldData, fetchData } = useData(props.container, {
    params: () => ({
      [pageField.value]: pageStartWith.value,
      [pageSizeField.value]: rows.value,
    }),
  });

  /** 列配置数组 */
  const columns = computed<TableColumn[]>(() => containerModel.value.columns || []);

  /** 表格层统一预取列数据源，单元格只读缓存，避免每个单元格重复请求 */
  watch(
    columns,
    (list) => {
      list.forEach((col) => {
        if (!columnsHasDataModel.has(col.type) || !col.dataModel) {
          return;
        }
        void dataSourceStore.fetchDataByModel(col.id, col.dataModel);
      });
    },
    { immediate: true, deep: true }
  );

  /** 每个配置了数据源的列，按列 id 读取一次解析结果，供单元格直接消费 */
  const columnDataMap = computed<Record<string, Record<string, any> | null>>(() => {
    const map: Record<string, Record<string, any> | null> = {};
    columns.value.forEach((col) => {
      if (!columnsHasDataModel.has(col.type) || !col.dataModel) {
        return;
      }
      map[col.id] = dataSourceStore.applyDataByModel(col.id, col.dataModel);
    });
    return map;
  });

  /** 渲染用列：仅给带数据源的列注入 options，其余列保持原引用以减少重渲染 */
  const renderColumns = computed<TableColumnRender[]>(() =>
    columns.value.map((col) => {
      if (!(col.id in columnDataMap.value)) return col;
      return { ...col, options: columnDataMap.value[col.id] };
    })
  );

  /** 供单元格（如多字段列）按字段反查同表列配置及其单元格组件 */
  provide('page-table-columns', renderColumns);

  /** 映射到 DataTable 的 selectionMode prop */
  const selectionMode = computed(() => resolveSelectionMode(columns.value));

  /** 选中行（供 selectionMode 使用） */
  const selectedRows = ref<Record<string, unknown>[]>([]);

  /** 数据缺省占位：字段为 undefined / null 时展示，未配置时默认 '-' */
  const emptyCellPlaceholder = computed(() => containerModel.value.emptyCellPlaceholder ?? '-');

  /** 字段值是否为空：undefined / null / '' 视为空 */
  function isEmptyFieldValue(value: unknown): boolean {
    return value === undefined || value === null || value === '';
  }

  /** 分页改变时触发 */
  function handlePageChange(event: DataTablePageEvent) {
    fetchData(
      {
        [pageField.value]: event.page + Number(pageStartWith.value), // PrimeVue page 从 0 开始
        [pageSizeField.value]: event.rows,
      },
      { force: true }
    );
  }
</script>

<template>
  <DataTable
    v-if="container"
    :value="data as unknown as any[]"
    v-bind="resolveTableProps(containerModel)"
    class="page-table-container h-full w-full"
    :loading="loading"
    :first="0"
    :totalRecords="totalRecords"
    :selection-mode="selectionMode"
    v-model:selection="selectedRows"
    @page="handlePageChange"
  >
    <template v-if="!loading" #empty>
      <div
        class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center text-xs text-gray-400 dark:text-gray-500"
      >
        {{ containerModel.emptyText }}
      </div>
    </template>

    <!-- 动态列：按配置顺序渲染，属性映射由 resolveColumnProps 统一处理 -->
    <Column
      v-for="col in renderColumns.filter((col) => !col.hide)"
      :key="col.id"
      v-bind="resolveColumnProps(col)"
    >
      <!-- 自动序号列 -->
      <template v-if="col.type === 'index'" #body="slotProps">{{ slotProps.index + 1 }}</template>
      <!-- 数据列 -->
      <template v-else-if="isDataColumn(col.type)" #body="slotProps">
        <!-- 字段为 undefined / null / '' 时展示缺省占位 -->
        <!-- multiField 列没有绑定字段 -->
        <template
          v-if="
            col.type !== 'multiFields' &&
            isEmptyFieldValue(resolveFieldOriginData(slotProps.data, col.field))
          "
        >
          {{ emptyCellPlaceholder }}
        </template>
        <!-- 列类型注册了渲染组件时，用组件渲染自定义单元格 -->
        <component
          v-else-if="getColumnMeta(col.type)?.component"
          :is="getColumnMeta(col.type)!.component"
          :row="slotProps.data"
          :column="col"
        />
        <template v-else>
          {{ resolveFieldPrefix(col.field) }}
          {{ resolveFieldOriginData(slotProps.data, col.field) }}
          {{ resolveFieldSuffix(col.field) }}
        </template>
      </template>
    </Column>
    <!-- 操作列 -->
    <Column
      v-if="containerModel?.actionColumnConfig?.enable"
      :key="'action-column'"
      v-bind="resolveColumnProps(containerModel.actionColumnConfig || {})"
    >
      <template #body="slotProps">
        <ActionColumn
          :row="slotProps.data"
          :column="containerModel.actionColumnConfig || {}"
          :actionBtns="containerModel.actionBtns || []"
        />
      </template>
    </Column>
  </DataTable>
</template>
