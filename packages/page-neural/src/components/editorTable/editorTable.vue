<!--
可编辑表格组件
基于 PrimeVue DataTable，支持 v-model 双向绑定数据，列通过 editConfig 控制单元格编辑
-->
<script setup lang="ts">
  import ColorPicker from '@neural/components/colorPicker';
  import TagTypes from '@neural/components/tagTypes';
  import { nestedFormControl } from '@neural/data/form';
  import { getColumnMeta } from '@neural/data/table';
  import { resolveColumnProps } from '@neural/shared/table';
  import type { BuiltinEditComponentType, TableColumn } from '@neural/types/table';
  import { computedAsync } from '@vueuse/core';
  import { isEqual, isFunction } from 'lodash-es';
  import Button from 'primevue/button';
  import Column from 'primevue/column';
  import type { DataTableCellEditCompleteEvent } from 'primevue/datatable';
  import DataTable from 'primevue/datatable';
  import InputNumber from 'primevue/inputnumber';
  import InputText from 'primevue/inputtext';
  import Select from 'primevue/select';
  import Tag from 'primevue/tag';
  import ToggleSwitch from 'primevue/toggleswitch';
  import { computed, h, shallowRef, watch, type Component } from 'vue';

  import NeuralIcon from '../icon';
  import PageTreePicker from '../pageTreePicker';

  type EditComponentMap = Partial<Record<BuiltinEditComponentType, Component>>;

  defineOptions({
    name: 'EditorTable',
  });

  /** 内置编辑组件 key → PrimeVue 组件映射 */
  const EDIT_COMPONENT_MAP: Record<string, Component> = {
    InputText: InputText,
    InputNumber: InputNumber,
    Select: Select,
    ColorPicker: ColorPicker,
    TagTypes: TagTypes,
    PageTreePicker: PageTreePicker,
    ToggleSwitch: ToggleSwitch,
  };

  const placeholder = h('span', { class: 'text-gray-400 text-xs' }, '点击编辑');

  // 不同的编辑类型对应的渲染函数
  const renderComponent: EditComponentMap = {
    Select: ({ row, column }: { row: Record<string, any>; column: TableColumn }) => {
      const value = row[column.field as string];
      const { options } = column.editConfig || {};
      const option = options?.find((m: { value: string; label: string }) => m.value === value);
      return h('div', {}, option ? `${option?.label || ''}(${value})` : placeholder);
    },
    TagTypes: ({ row, column }: { row: Record<string, any>; column: TableColumn }) => {
      const value = row[column.field as string];
      return h(Tag, { severity: value || 'info' }, { default: () => value || placeholder });
    },
    ToggleSwitch: ({ row, column }: { row: Record<string, any>; column: TableColumn }) => {
      const value = row[column.field as string];
      return h('span', {}, value ? '开启' : '关闭');
    },
  };

  // 获取列对应的渲染组件
  // 优先级：列配置 > editorTable内置 > 默认内置组件
  const getRenderComponent = (col: TableColumn) => {
    return (
      col.renderComponent ||
      renderComponent[col.editConfig?.component as BuiltinEditComponentType] ||
      getColumnMeta(col.type)?.component
    );
  };

  /** 编辑配置中需要剥离的字段，不作为 props 透传给编辑组件 */
  const EDIT_CONFIG_RESERVED = new Set(['enable', 'component', 'options', 'componentProps']);

  // ---------- Props & v-model ----------

  const modelValue = defineModel<Record<string, unknown>[]>('modelValue');

  /** 自定义新增行回调的入参 */
  interface AddRowContext {
    /** 当前所有行（快照） */
    rows: Record<string, unknown>[];
    /** 按列配置生成的默认空行 */
    defaultRow: Record<string, unknown>;
  }

  const props = defineProps<{
    /** 列配置数组，或返回列配置的函数（支持异步） */
    columns: TableColumn[] | (() => TableColumn[] | Promise<TableColumn[]>);
    /**
     * 自定义新增行行为：
     * 返回一行 / 多行时按返回值追加，返回 null / undefined 时不追加；未配置时追加默认空行
     */
    customAddRow?: (
      context: AddRowContext
    ) =>
      | Record<string, unknown>
      | Record<string, unknown>[]
      | null
      | undefined
      | Promise<Record<string, unknown> | Record<string, unknown>[] | null | undefined>;
  }>();

  // ---------- 工具方法 ----------

  /** 兼容数组与函数（支持异步）两种 columns 传参形式 */
  const asyncColumns = computedAsync<TableColumn[]>(async () => {
    const raw = props.columns;
    if (isFunction(raw)) return (await raw()) || [];
    return raw || [];
  }, []);

  /**
   * 对外使用的列配置：内容未变化时保持原数组引用。
   * 表单每次重渲染都会重新生成等值的函数型 columns，若直接替换引用，
   * DataTable 会重建列，导致正在编辑的单元格（如颜色选择 Popover）被卸载而无法显示。
   */
  const tableColumns = shallowRef<TableColumn[]>([]);
  watch(
    asyncColumns,
    (next) => {
      if (isEqual(next, tableColumns.value)) return;
      tableColumns.value = next;
    },
    { immediate: true }
  );

  /** 末尾操作列配置：固定宽度、内容居中 */
  const ACTION_COLUMN: TableColumn = {
    id: '__action__',
    type: 'button',
    title: '操作',
    field: '',
    width: 80,
    align: 'center',
    fixed: null,
    sortable: false,
  };

  /** 复用列属性映射，保证表头 / 表体对齐方式与其它列一致 */
  const actionColumnProps = computed(() => ({
    ...resolveColumnProps(ACTION_COLUMN),
    header: ACTION_COLUMN.title,
  }));

  /** 初始进入或父组件更新时，若 v-model 传入的是字符串则自动归一化为数组 */
  watch(
    () => modelValue.value as unknown,
    (value) => {
      if (!Array.isArray(value)) {
        console.warn('v-model 必须为数组，已自动归一化为 []');
        modelValue.value = [];
      }
    },
    { immediate: true, once: true }
  );

  /**
   * 解析列的编辑组件。
   */
  function resolveEditComp(col: TableColumn): Component {
    const { component } = col.editConfig || {};
    const key: string = (component as BuiltinEditComponentType) ?? 'InputText';
    return EDIT_COMPONENT_MAP[key] ?? InputText;
  }

  /**
   * 解析传递给编辑组件的 props。
   * - 从 editConfig 中剥离保留字段后透传
   * - Select 组件额外注入 options
   */
  function resolveEditProps(col: TableColumn): Record<string, unknown> {
    const cfg = col.editConfig;
    if (!cfg) return {};

    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(cfg)) {
      if (!EDIT_CONFIG_RESERVED.has(key)) out[key] = val;
    }
    if (cfg.options) out.options = cfg.options;
    if (cfg.componentProps) Object.assign(out, cfg.componentProps || {});
    return out;
  }

  /** 判断列是否开启编辑 */
  function isEditable(col: TableColumn): boolean {
    return !!col.editConfig?.enable && !!col.field;
  }

  /**
   * 根据 columns 构造一行默认空数据。
   * 可编辑字段按列类型填入基础默认值（string/number/undefined）。
   */
  function buildEmptyRow(): Record<string, unknown> {
    const row: Record<string, unknown> = {};
    for (const col of tableColumns.value) {
      if (!col.field) continue;
      if (!isEditable(col)) continue;
      const cfg = col.editConfig;
      const comp = cfg?.component;
      if (comp === 'InputNumber') {
        row[col.field as string] = 0;
      } else if (comp === 'Select') {
        row[col.field as string] = undefined;
      } else {
        row[col.field as string] = '';
      }
    }
    return row;
  }

  /**
   * 在表格末尾追加数据行。
   * 配置了 customAddRow 时以其返回值为准；否则追加按列配置生成的空行。
   * 通过替换整个数组引用触发 v-model 更新，避免直接修改 reactive 数组的歧义。
   */
  async function addRow(): Promise<void> {
    const rows = modelValue.value ?? [];
    const defaultRow = buildEmptyRow();
    let nextRows: Record<string, unknown>[] = [defaultRow];

    if (props.customAddRow) {
      const result = await props.customAddRow({ rows: [...rows], defaultRow });
      if (result == null) return;
      nextRows = Array.isArray(result) ? result : [result];
    }

    modelValue.value = [...rows, ...nextRows];
  }

  /**
   * 删除指定行。
   * 通过替换整个数组引用触发 v-model 更新。
   */
  function deleteRow(index: number): void {
    const next = [...(modelValue.value ?? [])];
    next.splice(index, 1);
    modelValue.value = next;
  }

  const onCellEditComplete = (event: DataTableCellEditCompleteEvent) => {
    // PrimeVue 弹层（TreeSelect / Select / ColorPicker / DatePicker 等）经 Portal 挂载到 body，
    // 点击弹层会被 DataTable 的 documentEditListener 判定为「单元格外部」而结束编辑。
    // 拦截弹层内部点击，保持编辑态。
    // PrimeVue 5 组件命名约定：弹层/面板元素类名以 -overlay / -panel / -menu 结尾。
    const target = event.originalEvent?.target as Element | null;

    if (
      target?.closest?.(
        '.p-popover, [class$="-overlay"], [class$="-panel"], [class$="-menu"], [class$="-tooltip"]'
      )
    ) {
      (
        event as DataTableCellEditCompleteEvent & { preventDefault?: () => void }
      ).preventDefault?.();
      return;
    }

    let { data, newValue, field } = event;
    data[field] = newValue;
  };

  // 暴露方法给父组件：<EditorTable ref="tableRef" /> → tableRef.addRow()
  defineExpose({ addRow });
</script>

<template>
  <div class="flex h-full w-full flex-col">
    <!-- 顶部操作栏：添加行按钮 -->
    <div class="mb-2 flex justify-end">
      <Button size="small" severity="secondary" outlined @click="addRow">
        <NeuralIcon name="Plus" :size="12" class="shrink-0" />
        添加
      </Button>
    </div>
    <DataTable
      v-if="Array.isArray(modelValue)"
      :value="modelValue"
      class="page-table-container h-full w-full"
      :scrollable="true"
      showGridlines
      editMode="cell"
      :pt="{
        column: {
          bodycell: ({ state }: any) => ({
            class: [{ 'py-0!': state['d_editing'] }],
          }),
        },
      }"
      @cell-edit-complete="onCellEditComplete"
    >
      <template #empty>
        <div class="flex min-h-30 flex-col items-center justify-center gap-3 py-6 text-center">
          <p class="text-xs text-gray-400 dark:text-gray-500">暂无数据</p>
        </div>
      </template>

      <Column
        v-for="col in tableColumns"
        :key="col.id"
        v-bind="resolveColumnProps(col)"
        :header="''"
      >
        <!-- 表头：可编辑列在标题后追加编辑图标 -->
        <template #header>
          <span class="p-datatable-column-title">
            {{ col.title }}
            <NeuralIcon v-if="isEditable(col)" name="PencilLine" :size="10" class="shrink-0" />
          </span>
        </template>
        <template #body="slotProps">
          <!-- 非编辑模式：复用现有列类型的自定义渲染组件 -->
          <component
            v-if="getRenderComponent(col)"
            :is="getRenderComponent(col)"
            :row="slotProps.data"
            :column="col"
          />
          <!-- 默认：直接展示字段值 -->
          <template v-else>{{ slotProps.data[col.field as string] }}</template>
        </template>
        <!-- 编辑模式：启用 editConfig.enable 的数据列渲染编辑组件 -->
        <template v-if="isEditable(col)" #editor="{ data }">
          <component
            :is="resolveEditComp(col)"
            v-model="data[col.field as string]"
            v-bind="resolveEditProps(col)"
            size="small"
            :form-control="nestedFormControl"
            autofocus
          />
        </template>
      </Column>

      <!-- 操作列：删除当前行 -->
      <Column v-bind="actionColumnProps" style="width: 40px">
        <template #body="{ index }">
          <Button severity="danger" text size="small" icon-only @click="deleteRow(index)">
            <NeuralIcon name="Trash2" :size="14" />
          </Button>
        </template>
      </Column>
    </DataTable>
  </div>
</template>
