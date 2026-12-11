<script setup lang="ts">
  import { isDataModelValid } from '@neural/core/utils';
  import { DATA_MODEL_MODE_OPTIONS } from '@neural/data/options';
  import { resolveDataModelMode } from '@neural/shared/utils';
  import { usePageNeuralStore } from '@neural/store';
  import type { DataModelMode, DataModelOptions } from '@neural/types';
  import { computed } from 'vue';

  // 数据模型信息：按取数方式展开引用对象 / 数据源配置 / 自定义 JSON，供页面与容器信息弹层复用
  defineOptions({ name: 'DataModelInfo' });

  const props = defineProps<{
    dataModel?: DataModelOptions; // 待展示的数据模型配置
  }>();

  const pageNeuralStore = usePageNeuralStore();

  /** 信息行 */
  interface InfoRow {
    label: string;
    value: string;
  }

  /** 取数方式展示名称，未命中时回退 - */
  function modeLabel(mode?: DataModelMode | ''): string {
    return DATA_MODEL_MODE_OPTIONS.find((item) => item.value === mode)?.label ?? '-';
  }

  /** 引用对象的展示名称：页面 / 容器名称，查不到时回退 id */
  function referenceLabel(id?: string): string {
    if (!id) return '-';
    const name = pageNeuralStore.getPage(id)?.name ?? pageNeuralStore.getContainer(id)?.name;
    return name ? `${name}（${id}）` : id;
  }

  const rows = computed<InfoRow[]>(() => {
    const dataModel = props.dataModel;
    if (!isDataModelValid(dataModel) || !dataModel) {
      return [{ label: '数据模型', value: '未配置' }];
    }

    const mode = resolveDataModelMode(dataModel);
    const result: InfoRow[] = [{ label: '取数方式', value: modeLabel(mode) }];

    if (mode === 'reference') {
      result.push({ label: '引用对象', value: referenceLabel(dataModel.referenceId) });
    }

    if (mode === 'source') {
      const source = pageNeuralStore.dataSources.find((item) => item.id === dataModel.sourceId);
      result.push({
        label: '数据源',
        value: source ? `${source.name}（${source.type}）` : dataModel.sourceId || '-',
      });

      if (source?.type === 'http') {
        result.push({
          label: '请求地址',
          value: `${(source.method || 'get').toUpperCase()} ${source.url || '-'}`,
        });
      }

      // 容器级参数覆盖数据源自身参数，与实际取数逻辑保持一致
      const params = { ...source?.params, ...dataModel.params };
      if (Object.keys(params).length) {
        result.push({ label: '请求参数', value: JSON.stringify(params) });
      }
    }

    if (mode === 'custom' && dataModel.customJson) {
      result.push({ label: '自定义 JSON', value: dataModel.customJson });
    }

    if (dataModel.responseField) {
      result.push({ label: '响应字段', value: dataModel.responseField });
    }

    return result;
  });
</script>

<template>
  <div v-for="row in rows" :key="row.label" class="flex gap-2">
    <span class="w-16 shrink-0 text-gray-400 dark:text-gray-500">{{ row.label }}</span>
    <span class="break-all text-gray-700 dark:text-gray-200">{{ row.value }}</span>
  </div>
</template>
