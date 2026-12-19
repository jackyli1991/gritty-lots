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
  import {
    dataKey,
    fetchRaw,
    queryClient,
    resolveDataModelMode,
    resolveEntityDataModel,
    useEntityData,
  } from '@neural/shared/query';
  import { resolveColumnProps } from '@neural/shared/table';
  import { pickByResponseField } from '@neural/shared/utils';
  import type { Container, DataModelOptions } from '@neural/types';
  import type { TableColumn, TableColumnRender, TableModelValue } from '@neural/types/table';
  import type { QueryKey } from '@tanstack/vue-query';
  import { computedAsync } from '@vueuse/core';
  import Button from 'primevue/button';
  import Column from 'primevue/column';
  import DataTable from 'primevue/datatable';
  import type { DataTablePageEvent } from 'primevue/datatable';
  import vTooltip from 'primevue/tooltip';
  import {
    computed,
    effectScope,
    onScopeDispose,
    provide,
    ref,
    shallowRef,
    useTemplateRef,
    watch,
  } from 'vue';
  import type { ComputedRef, EffectScope, ShallowRef } from 'vue';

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
  // const columnDataMap = ref<Record<string, Record<string, any> | null>>({});
  // watch(
  //   columns,
  //   async (list) => {
  //     const next: Record<string, Record<string, any> | null> = {};
  //     await Promise.all(
  //       list
  //         .filter((col) => col.dataModel)
  //         .map(async (col) => {
  //           const model = col.dataModel!;
  //           try {
  //             const raw = await queryClient.query({
  //               queryKey: dataKey(col.id, model),
  //               queryFn: ({ signal }) => fetchRaw(model, {}, signal),
  //             });
  //             next[col.id] = pickByResponseField(raw, model.responseField) as Record<
  //               string,
  //               any
  //             > | null;
  //           } catch {
  //             next[col.id] = null;
  //           }
  //         })
  //     );
  //     columnDataMap.value = next;
  //   },
  //   { immediate: true, deep: true }
  // );

  /** 渲染用列：仅给带数据源的列注入 options，其余列保持原引用以减少重渲染 */
  // const renderColumns = computed<TableColumnRender[]>(() =>
  //   columns.value.map((col) => {
  //     if (!(col.id in columnDataMap.value)) return col;
  //     return { ...col, options: columnDataMap.value[col.id] };
  //   })
  // );

  /** 列取数任务：同列所有单元格共享的异步计算值，未被读取时不发请求 */
  type ColumnOptionsTask = ComputedRef<Record<string, any> | null>;

  /** 单列任务及配套状态 */
  interface ColumnOptionsEntry {
    /** 惰性取数任务 */
    task: ColumnOptionsTask;
    /** 列 dataModel 引用；配置被整体替换时更新以驱动任务重算 */
    model: ShallowRef<DataModelOptions | undefined>;
    /** 任务独立作用域，列被移除时停止其内部监听 */
    scope: EffectScope;
  }

  /** 列 id → 任务，保证同列只建一个任务、只取一次数 */
  const columnOptionsTasks = new Map<string, ColumnOptionsEntry>();

  /** 无数据源列共用空 options，避免为未配置数据的列创建任务 */
  const emptyColumnOptions: ColumnOptionsTask = computed(() => null);

  /** 引用源数据落地令牌：命中引用列前缀的缓存更新时自增，驱动任务重算读取最新缓存 */
  const columnOptionsVersion = ref(0);

  /**
   * 引用列的宽松匹配前缀：dataKey 前 4 段 ['neural-data', referenceId, refMode, fourth]。
   * refMode / fourth 由被引用实体自身的 dataModel 推导；引用目标配置缺失时退化为 2 段前缀。
   */
  function resolveReferencePrefix(model?: DataModelOptions): QueryKey | null {
    if (!model || resolveDataModelMode(model) !== 'reference' || !model.referenceId) return null;
    const referenceId = model.referenceId;
    const refModel = resolveEntityDataModel(referenceId);
    const refMode = resolveDataModelMode(refModel);
    if (!refMode) return ['neural-data', referenceId];
    const prefix: QueryKey = ['neural-data', referenceId, refMode];
    const targetId = refMode === 'source' ? refModel?.sourceId : refModel?.referenceId;
    return targetId ? [...prefix, targetId] : prefix;
  }

  /** 按前缀宽松匹配缓存，取最近更新且已有数据的一条（不区分 params / configHash） */
  function findCachedColumnOptions(
    prefix: QueryKey,
    responseField?: string
  ): Record<string, any> | null {
    const [latest] = queryClient
      .getQueryCache()
      .findAll({ queryKey: prefix })
      .filter((query) => query.state.data !== undefined)
      .toSorted((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);
    if (!latest) return null;
    return (pickByResponseField(latest.state.data, responseField) ?? null) as Record<
      string,
      any
    > | null;
  }

  /** 该 queryKey 是否命中任一引用列的宽松前缀 */
  function isReferenceColumnKey(key: QueryKey): boolean {
    if (key[0] !== 'neural-data') return false;
    return columns.value.some((col) => {
      const prefix = resolveReferencePrefix(col.dataModel);
      return !!prefix && prefix.every((segment, index) => key[index] === segment);
    });
  }

  /**
   * 按列 dataModel 取数：
   * - 引用列先按前 4 段宽松命中缓存，命中即复用（含被引用实体分页实例的最新数据），不再发请求
   * - 未命中按规范 dataKey 走 queryClient.query，由 TanStack 负责去重 / 缓存 / 引用链解析
   */
  async function loadColumnOptions(
    colId: string,
    model?: DataModelOptions
  ): Promise<Record<string, any> | null> {
    if (!model) return null;
    // 读取令牌建立依赖：引用源数据落地时本任务重算
    void columnOptionsVersion.value;

    const prefix = resolveReferencePrefix(model);
    if (prefix) {
      const cached = findCachedColumnOptions(prefix, model.responseField);
      if (cached !== null) return cached;
    }

    try {
      const raw = await queryClient.query({
        queryKey: dataKey(colId, model),
        queryFn: ({ signal }) => fetchRaw(model, {}, signal),
      });
      return (pickByResponseField(raw, model.responseField) ?? null) as Record<string, any> | null;
    } catch {
      return null;
    }
  }

  /** 订阅缓存：引用源数据落定后推进令牌，让引用列任务重算并读到最新数据 */
  const stopColumnOptionsSubscribe = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.query.state.status !== 'success') return;
    if (!isReferenceColumnKey(event.query.queryKey)) return;
    columnOptionsVersion.value += 1;
  });

  /** 列被删除 / 取消数据源时清理任务，停止其内部监听 */
  watch(
    columns,
    (list) => {
      const activeIds = new Set(list.filter((col) => col.dataModel).map((col) => col.id));
      columnOptionsTasks.forEach((entry, colId) => {
        if (activeIds.has(colId)) return;
        entry.scope.stop();
        columnOptionsTasks.delete(colId);
      });
    },
    { deep: true }
  );

  onScopeDispose(() => {
    stopColumnOptionsSubscribe();
    columnOptionsTasks.forEach((entry) => entry.scope.stop());
    columnOptionsTasks.clear();
  });

  /**
   * 惰性创建并缓存某列的取数任务。
   * - 每个配置列只有一个 ComputedRef，同列 N 个单元格读的是同一个 .value
   * - lazy: true —— 只有单元格真正渲染、读取 .value 时才取数，未渲染的列不请求
   * - 列 dataModel 变更时只更新 model 引用，触发该列任务重算
   */
  function getColumnOptionsTask(column: TableColumnRender): ColumnOptionsTask {
    if (!column.dataModel) return emptyColumnOptions;

    const colId = column.id;
    const cached = columnOptionsTasks.get(colId);
    if (cached) {
      // 列 dataModel 被整体替换时同步引用；原地改字段由取数回调内的深层读取追踪
      if (cached.model.value !== column.dataModel) cached.model.value = column.dataModel;
      return cached.task;
    }
    console.log('create task', colId);

    const model = shallowRef<DataModelOptions | undefined>(column.dataModel);
    const scope = effectScope();
    const task = scope.run(() =>
      computedAsync(
        () => loadColumnOptions(colId, model.value),
        null as Record<string, any> | null,
        {
          lazy: true,
        }
      )
    )!;
    columnOptionsTasks.set(colId, { task, model, scope });
    return task;
  }

  /**
   * 注入给单元格：传入列 getter，返回该列共享的 options（ComputedRef）。
   * 用 getter 而非快照，列配置变更时 computed 会重新求值并同步 model 引用。
   * 单元格写法：const options = getColumnOptions(() => props.column) —— 读 .value 即响应式数据。
   */
  provide(
    'table-column-options',
    (columnGetter: () => TableColumnRender): ColumnOptionsTask =>
      computed<Record<string, any> | null>(() => getColumnOptionsTask(columnGetter()).value ?? null)
  );

  /** 供单元格（如多字段列）按字段反查同表列配置及其单元格组件 */
  provide('page-table-columns', columns);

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
      v-for="col in columns.filter((col) => !col.hide)"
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
