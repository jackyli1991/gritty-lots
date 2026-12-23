<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import CodeMirror from '@neural/components/codeMirror';
  import ObjectEditor from '@neural/components/objectEditor';
  import MethodTag from '@neural/core/components/MethodTag.vue';
  import { REFERENCE_SCOPES } from '@neural/data/const';
  import { nestedFormControl } from '@neural/data/form';
  import { DATA_MODEL_MODE_OPTIONS } from '@neural/data/options';
  import {
    fetchPreviewData,
    injectedReferenceContext,
    isReferenceScope,
    resolveDataModelMode,
    resolveInjectedContext,
    resolveReferenceScope,
  } from '@neural/shared/query';
  import { usePageNeuralStore } from '@neural/store';
  import type { DataModelMode, DataModelOptions, DataSource, PageProps } from '@neural/types';
  import type { ReferenceScope } from '@neural/types/dataModel';
  import Button from 'primevue/button';
  import Dialog from 'primevue/dialog';
  import InputText from 'primevue/inputtext';
  import Select from 'primevue/select';
  import SelectButton from 'primevue/selectbutton';
  import vTooltip from 'primevue/tooltip';
  import { computed, provide, ref } from 'vue';

  import { useOverlayAppendTo } from '../../composables/useOverlayAppendTo';

  interface Props {
    /** 数据模型配置，三种模式共用同一份扁平结构 */
    modelValue?: Partial<DataModelOptions> | null;
    name?: string;
    invalid?: boolean;
    disabled?: boolean;
    size?: 'small' | 'large';
    /** 引用模式可用的相对作用域；页面级数据源传空数组以禁用引用 */
    referenceScopes?: ReferenceScope[];
    /** 是否开启响应字段配置 */
    enableResponseField?: boolean;
  }

  const props = withDefaults(defineProps<Props>(), {
    modelValue: null,
    size: 'small',
    // 默认仅 @page；@current 由宿主表格容器的列配置显式开启
    referenceScopes: () => [REFERENCE_SCOPES.page],
    enableResponseField: true,
  });

  const emit = defineEmits<{ 'update:modelValue': [value: Partial<DataModelOptions>] }>();

  // 组件内部控件不继承外层 FormField 的 name，避免覆盖 dataModel 字段值
  provide('$pcFormField', { formControl: nestedFormControl });

  // 独立窗口模式下把覆盖层（Select / TreeSelect / Dialog）渲染到新窗口内
  const appendTo = useOverlayAppendTo();

  const pageNeuralStore = usePageNeuralStore();

  /** 当前模式，空配置默认展示数据源 */
  const mode = computed<DataModelMode>(() => resolveDataModelMode(props.modelValue) || 'source');

  /** 可用的取数方式：无可用引用作用域时隐藏"引用" */
  const modeOptions = computed(() =>
    props.referenceScopes.length === 0
      ? DATA_MODEL_MODE_OPTIONS.filter((item) => item.value !== 'reference')
      : DATA_MODEL_MODE_OPTIONS
  );

  /** 引用作用域的单选选项 */
  const scopeOptions = computed(() =>
    props.referenceScopes.map((value) => ({
      label: value === REFERENCE_SCOPES.page ? '当前页面' : '当前容器',
      value,
    }))
  );

  const isReferenceScopeAvailable = function (scope?: ReferenceScope) {
    return isReferenceScope(scope) && props.referenceScopes.includes(scope);
  };

  /** 当前引用作用域（历史绝对 id 不在选项中时返回 undefined，不选中任何项） */
  const selectedScope = computed<ReferenceScope | undefined>(() => {
    const id = props.modelValue?.referScope;
    return isReferenceScopeAvailable(id) ? id : undefined;
  });

  /** 合并新增字段后回写，保证双向绑定同步（同模式内更新时保留已有字段） */
  function emitPatch(patch: Partial<DataModelOptions>, nextMode: DataModelMode) {
    emit('update:modelValue', { ...props.modelValue, ...patch, mode: nextMode });
  }

  /** 切换模式：只保留当前模式对应的字段，清理其它模式的字段 */
  function onModeChange(value: DataModelMode) {
    const base = props.modelValue ?? {};
    const next: Partial<DataModelOptions> = { mode: value };
    if (value === 'reference') {
      // 默认选中第一个可用作用域；历史绝对 id 不在候选中时重新选择
      next.referScope = isReferenceScopeAvailable(base.referScope)
        ? base.referScope
        : props.referenceScopes[0];
      next.referenceId = '';
      if (props.enableResponseField) {
        next.responseField = base.responseField || '';
      }
    } else if (value === 'source') {
      next.sourceId = base.sourceId;
      next.params = base.params;
      if (props.enableResponseField) {
        next.responseField = base.responseField || '';
      }
    } else {
      next.customJson = base.customJson;
      if (props.enableResponseField) {
        next.responseField = base.responseField || '';
      }
    }
    emit('update:modelValue', next);
  }

  /** 引用作用域切换：不同作用域下 referenceId 语义不同，清空避免误用 */
  function onScopeChange(value: ReferenceScope) {
    emitPatch({ referScope: value, referenceId: '' }, 'reference');
  }

  /** 引用上下文：渲染态取祖先注入值，编辑态回退到 store */
  const referenceContext = injectedReferenceContext();

  /** 当前页面：按 @page 作用域解析出页面 id 再取页面 */
  const currentPage = computed(() => {
    if (selectedScope.value !== REFERENCE_SCOPES.page) return undefined;
    const pageId = resolveReferenceScope(
      selectedScope.value,
      resolveInjectedContext(referenceContext)
    );
    return pageId ? pageNeuralStore.getPage(pageId) : undefined;
  });

  /** @page 可选数据源：当前页面 props.dataSourceList，绑定值为条目的 sourceId */
  const pageSourceOptions = computed(() => {
    const list = currentPage.value?.props?.dataSourceList ?? [];
    return list
      .filter((item) => !!item.sourceId)
      .map((item: PageProps['dataSourceList'][number]) => {
        if (item.mode === 'custom') {
          return {
            value: item.sourceId || '',
            badge: 'CUSTOM',
            label: item.customJson || '自定义数据',
          };
        }
        const source = pageNeuralStore.dataSources.find((ds) => ds.id === item.sourceId);
        return {
          value: item.sourceId || '',
          badge: (source?.type || 'json').toUpperCase(),
          label: source?.name || item.sourceId || '未知数据源',
        };
      });
  });

  /** @page 数据源选择：绑定到 referenceId */
  function onReferenceSourceChange(value: string | null) {
    emitPatch({ referenceId: value || '' }, 'reference');
  }

  /** 数据源模式下当前选中的数据源 */
  const sourceOptions = computed(() => pageNeuralStore.dataSources);

  const selectedSource = computed(() =>
    pageNeuralStore.dataSources.find((item) => item.id === props.modelValue?.sourceId)
  );

  /** http 数据源才需要请求参数与数据字段 */
  const isHttpSource = computed(() => selectedSource.value?.type === 'http');

  /** 数据源详情：json 显示 JSON 内容，http 显示 url */
  function sourceDetail(source: DataSource): string {
    return source.type === 'json' ? source.json || '' : source.url || '';
  }

  function onSourceChange(value: string | null) {
    emitPatch({ sourceId: value || '' }, 'source');
  }

  function onParamsChange(value: Record<string, unknown>) {
    emitPatch({ params: value as Record<string, string> }, 'source');
  }

  function onResponseFieldChange(value?: string) {
    emitPatch({ responseField: value ?? '' }, mode.value);
  }

  /** 自定义模式的 JSON 校验提示，空值不提示 */
  const customJsonError = computed(() => {
    const text = props.modelValue?.customJson?.trim();
    if (!text) return '';
    try {
      JSON.parse(text);
      return '';
    } catch {
      return 'JSON 格式不正确';
    }
  });

  function onCustomJsonChange(value: string) {
    emitPatch({ customJson: value }, 'custom');
  }

  /** 预览弹窗显隐 */
  const previewVisible = ref(false);

  /** 预览数据加载中 */
  const previewLoading = ref(false);

  /** 预览数据 */
  const previewData = ref<unknown>(null);

  /** 三种模式都可预览：引用看来源、数据源看选中数据源、自定义看 JSON */
  const canPreview = computed(() => {
    if (mode.value === 'reference') {
      // @page 需先选定页面数据源；@current 选定作用域即可
      return selectedScope.value === REFERENCE_SCOPES.page
        ? !!props.modelValue?.referenceId
        : !!selectedScope.value;
    }
    if (mode.value === 'source') return !!selectedSource.value;
    return !!props.modelValue?.customJson?.trim();
  });

  /** 预览内容序列化，空数据返回空字符串 */
  const previewText = computed(() => {
    if (previewData.value === null || previewData.value === undefined) return '';
    try {
      return JSON.stringify(previewData.value, null, 2);
    } catch {
      return String(previewData.value);
    }
  });

  /** 按当前模式预览数据：一次性取数，不污染真实实体缓存 */
  async function openPreview() {
    const dataModel: Partial<DataModelOptions> = { ...props.modelValue, mode: mode.value };
    previewData.value = null;
    previewVisible.value = true;
    previewLoading.value = true;
    try {
      previewData.value = await fetchPreviewData(dataModel, {
        context: resolveInjectedContext(referenceContext),
      });
    } catch {
      previewData.value = null;
    } finally {
      previewLoading.value = false;
    }
  }
</script>

<template>
  <div class="flex w-full flex-col gap-2">
    <div class="flex items-center gap-2">
      <SelectButton
        :model-value="mode"
        :options="modeOptions"
        option-label="label"
        option-value="value"
        :size="size"
        :allow-empty="false"
        :disabled="disabled"
        class="min-w-0"
        :form-control="nestedFormControl"
        @update:model-value="onModeChange"
      />
      <div class="flex-1 flex justify-end items-center gap-2">
        <!-- 预览按钮：三种模式均可预览当前配置的数据 -->
        <Button
          text
          rounded
          v-tooltip.top="{ value: '预览数据' }"
          :size="size"
          severity="secondary"
          :disabled="!canPreview"
          @click="openPreview"
        >
          <NeuralIcon name="Eye" :size="14" />
          <span>预览</span>
        </Button>
      </div>

      <Dialog
        v-model:visible="previewVisible"
        :append-to="appendTo"
        modal
        header="数据预览"
        class="w-2xl! max-w-[80vw]"
        :pt="{ header: { class: 'py-2!' }, title: { class: 'text-sm!' } }"
      >
        <div
          v-if="previewLoading"
          class="py-6 text-center text-xs text-gray-400 dark:text-gray-500"
        >
          正在加载数据...
        </div>
        <pre
          v-else-if="previewText"
          class="max-h-[60vh] overflow-auto rounded bg-gray-50 p-3 text-xs break-all whitespace-pre-wrap text-gray-700 dark:bg-gray-900 dark:text-gray-200"
          v-text="previewText"
        />
        <div v-else class="py-6 text-center text-xs text-gray-400 dark:text-gray-500">暂无数据</div>
      </Dialog>
    </div>

    <!-- 引用：相对作用域单选，避免嵌套引用配置 -->
    <template v-if="mode === 'reference'">
      <div class="flex min-w-0 items-center gap-2">
        <div class="flex-1">
          <div class="shrink-0 text-xs text-gray-500 dark:text-gray-400 mb-1">数据来源</div>
          <SelectButton
            :model-value="selectedScope"
            :options="scopeOptions"
            option-label="label"
            option-value="value"
            :size="size"
            :allow-empty="false"
            :disabled="disabled"
            class="min-w-0 shrink-0"
            :form-control="nestedFormControl"
            @update:model-value="(value: ReferenceScope) => onScopeChange(value)"
          />
        </div>
        <!-- @page：从当前编辑页面的 props.dataSourceList 中选择数据源 -->
        <div v-if="selectedScope === REFERENCE_SCOPES.page" class="flex-1">
          <div class="shrink-0 text-xs text-gray-500 dark:text-gray-400 mb-1">页面数据源</div>
          <Select
            :model-value="modelValue?.referenceId"
            :append-to="appendTo"
            :options="pageSourceOptions"
            option-label="label"
            option-value="value"
            placeholder="请选择数据源"
            show-clear
            fluid
            :size="size"
            :invalid="invalid"
            :disabled="disabled"
            class="min-w-0 flex-1"
            :form-control="nestedFormControl"
            empty-message="当前页面暂无数据源"
            @update:model-value="onReferenceSourceChange"
          >
            <template #option="{ option }">
              <div class="flex min-w-0 items-center gap-2 overflow-hidden py-1">
                <span
                  class="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500 dark:bg-gray-700 dark:text-gray-300"
                >
                  {{ option.badge }}
                </span>
                <span class="min-w-0 truncate text-sm font-medium text-gray-800 dark:text-gray-100">
                  {{ option.label }}
                </span>
              </div>
            </template>
          </Select>
        </div>
      </div>
    </template>

    <!-- 数据源：选择数据源，http 类型可配置请求参数与数据字段 -->
    <template v-else-if="mode === 'source'">
      <div class="mb-1 text-xs text-gray-500 dark:text-gray-400">选择接口</div>
      <Select
        :model-value="modelValue?.sourceId"
        :append-to="appendTo"
        :options="sourceOptions"
        option-label="name"
        option-value="id"
        filter
        :filter-fields="['name', 'url', 'json']"
        filter-placeholder="搜索数据源名称/URL/JSON..."
        auto-filter-focus
        reset-filter-on-hide
        empty-filter-message="未找到匹配的数据源"
        empty-message="暂无数据源"
        placeholder="请选择数据源"
        show-clear
        fluid
        :size="size"
        :invalid="invalid"
        :disabled="disabled"
        :form-control="nestedFormControl"
        @update:model-value="onSourceChange"
      >
        <!-- 选中项回显：名称、类型、method、url/json -->
        <template #value="{ placeholder }">
          <div v-if="selectedSource" class="flex min-w-0 items-center gap-2">
            <span
              class="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500 dark:bg-gray-700 dark:text-gray-300"
            >
              {{ selectedSource.type?.toUpperCase() }}
            </span>
            <MethodTag v-if="selectedSource.method" :method="selectedSource.method" />
            <span class="text-sm font-medium text-gray-800 dark:text-gray-100">
              {{ selectedSource.name }}
            </span>
            <span
              v-if="sourceDetail(selectedSource)"
              class="truncate font-mono text-xs text-gray-400 dark:text-gray-500"
            >
              {{ sourceDetail(selectedSource) }}
            </span>
          </div>
          <span v-else class="text-gray-400 dark:text-gray-500">
            {{ placeholder || '请选择数据源' }}
          </span>
        </template>

        <!-- 选项：名称 + 类型徽标，url/json 走悬停提示 -->
        <template #option="{ option }">
          <div
            v-tooltip="sourceDetail(option)"
            class="flex min-w-0 items-center gap-2 overflow-hidden py-1"
          >
            <span
              class="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500 dark:bg-gray-700 dark:text-gray-300"
            >
              {{ option.type?.toUpperCase() }}
            </span>
            <span class="min-w-0 truncate text-sm font-medium text-gray-800 dark:text-gray-100">
              {{ option.name }}
            </span>
          </div>
        </template>
      </Select>
      <div v-if="isHttpSource">
        <div class="mb-1 text-xs text-gray-500 dark:text-gray-400">请求参数</div>
        <ObjectEditor
          :model-value="modelValue?.params || {}"
          placeholder="请求参数"
          :disabled="disabled"
          @update:model-value="onParamsChange"
        />
      </div>
    </template>

    <!-- 自定义：CodeMirror 编辑 JSON -->
    <template v-else>
      <CodeMirror
        :model-value="modelValue?.customJson || ''"
        height="220px"
        :editable="!disabled"
        @update:model-value="onCustomJsonChange"
      />
      <small v-if="customJsonError" class="block text-xs text-red-500">{{ customJsonError }}</small>
    </template>

    <div v-if="enableResponseField">
      <div class="mb-1 text-xs text-gray-500 dark:text-gray-400">数据字段</div>
      <InputText
        :model-value="modelValue?.responseField || ''"
        placeholder="获取指定字段数据（可选）"
        fluid
        :size="size"
        :invalid="invalid"
        :disabled="disabled"
        :form-control="nestedFormControl"
        @update:model-value="onResponseFieldChange"
      />
    </div>
  </div>
</template>
