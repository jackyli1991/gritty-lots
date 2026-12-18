<!--
表格容器（渲染层）
基于 PrimeVue DataTable 的基座，列由配置动态渲染
-->
<script setup lang="ts">
  import NeuralIcon from '@neural/components/icon';
  import { getColumnMeta, isDataColumn } from '@neural/data/table';
  import RenderButton from '@neural/render/materials/button.vue';
  import ActionColumn from '@neural/render/table/cells/action/index.vue';
  import {
    resolveSelectionMode,
    resolveTableProps,
    resolveFieldOriginData,
    resolveFieldPrefix,
    resolveFieldSuffix,
  } from '@neural/render/utils/table';
  import StatusPlaceholder from '@neural/shared/components/statusPlaceholder/index.vue';
  import { dataKey, fetchRaw, queryClient, useEntityData } from '@neural/shared/query';
  import { resolveColumnProps } from '@neural/shared/table';
  import { pickByResponseField } from '@neural/shared/utils';
  import type { Container } from '@neural/types';
  import type { TableColumn, TableColumnRender, TableModelValue } from '@neural/types/table';
  import Button from 'primevue/button';
  import Column from 'primevue/column';
  import DataTable from 'primevue/datatable';
  import type { DataTablePageEvent } from 'primevue/datatable';
  import vTooltip from 'primevue/tooltip';
  import { computed, provide, ref, watch, useTemplateRef } from 'vue';

  defineOptions({
    name: 'PageTableContainer',
  });

  interface ContainerProps {
    container: Container;
  }

  const props = defineProps<ContainerProps>();

  const dataTableRef = useTemplateRef<typeof DataTable>('dataTable');

  /** 容器级配置（列 / 空文案 / 选择模式 等） */
  const containerModel = computed<TableModelValue>(
    () => (props.container?.props.containerModel as TableModelValue) || ({} as TableModelValue)
  );

  /** 页面顶部操作按钮 */
  const tableBtns = computed(() => containerModel.value.tableBtns || []);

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

  const { data, loading, getExtraFieldData, fetchData } = useEntityData(() => props.container, {
    params: () => ({
      [pageField.value]: pageStartWith.value,
      [pageSizeField.value]: rows.value,
    }),
  });

  /** 列配置数组 */
  const columns = computed<TableColumn[]>(() => containerModel.value.columns || []);
  // 表格数据, 确保数据为数组
  const tableData = computed(() => {
    if (Array.isArray(data.value)) return data.value;
    return [];
  });

  /** 表格层统一预取列数据源，结果写入 queryClient（自动去重 / GC），避免每个单元格重复请求 */
  const columnDataMap = ref<Record<string, Record<string, any> | null>>({});
  watch(
    columns,
    async (list) => {
      const next: Record<string, Record<string, any> | null> = {};
      await Promise.all(
        list
          .filter((col) => col.dataModel)
          .map(async (col) => {
            const model = col.dataModel!;
            try {
              const raw = await queryClient.query({
                queryKey: dataKey(col.id, model),
                queryFn: ({ signal }) => fetchRaw(model, {}, signal),
              });
              next[col.id] = pickByResponseField(raw, model.responseField) as Record<
                string,
                any
              > | null;
            } catch {
              next[col.id] = null;
            }
          })
      );
      columnDataMap.value = next;
    },
    { immediate: true, deep: true }
  );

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

  // 单选和多选选中条数
  const selectedRowsCount = computed(() => {
    return Array.isArray(selectedRows.value)
      ? selectedRows.value.length
      : selectedRows.value
        ? 1
        : 0;
  });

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
        [pageField.value]: event.page + Number(pageStartWith.value),
        [pageSizeField.value]: event.rows,
      },
      { force: true }
    );
  }

  function refresh() {
    const dt = dataTableRef.value as any;
    // 重置到第一页，取组件内部最新 rows（用户可能在分页器上调整过每页条数）
    dt?.resetPage?.();
    const pageRows = dt?.d_rows ?? rows.value;
    const page = 0;
    handlePageChange({ page, rows: pageRows } as DataTablePageEvent);
  }
</script>

<template>
  <DataTable
    v-if="container"
    ref="dataTable"
    :value="tableData as unknown as any[]"
    v-bind="resolveTableProps(containerModel)"
    class="p-neural-container-table h-full w-full"
    :loading="loading"
    :first="0"
    :totalRecords="totalRecords"
    :selection-mode="selectionMode"
    v-model:selection="selectedRows"
    @page="handlePageChange"
  >
    <template #header>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <span v-show="selectedRowsCount > 0" class="text-l font-bold"
            >已选 {{ selectedRowsCount }} 条</span
          >
          <RenderButton v-for="btn in tableBtns" :key="btn.id" :button="btn" />
        </div>
        <div class="flex items-center gap-3">
          <Button
            v-tooltip.top="{ value: '刷新' }"
            iconOnly
            rounded
            severity="secondary"
            size="small"
            variant="outlined"
            raised
            @click="refresh"
          >
            <NeuralIcon name="RefreshCw" :size="14" />
          </Button>
          <Button
            v-tooltip.top="{ value: '设置' }"
            iconOnly
            rounded
            severity="secondary"
            size="small"
            variant="outlined"
            raised
          >
            <NeuralIcon name="Settings" :size="14" />
          </Button>
        </div>
      </div>
    </template>
    <template v-if="!loading" #empty>
      <StatusPlaceholder
        class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        status="empty"
        :text="containerModel.emptyText"
      />
    </template>

    <!-- 动态列：按配置顺序渲染，属性映射由 resolveColumnProps 统一处理 -->
    <Column
      v-for="col in renderColumns.filter((col) => !col.hide)"
      :key="col.id"
      v-bind="resolveColumnProps(col)"
    >
      <template v-if="col.tips" #header>
        <NeuralIcon name="Info" v-tooltip.top="{ value: col.tips }" />
      </template>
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
      <template v-if="containerModel?.actionColumnConfig?.tips" #header>
        <NeuralIcon name="Info" v-tooltip.top="{ value: containerModel.actionColumnConfig.tips }" />
      </template>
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
