<script setup lang="ts">
  import { usePageNeuralStore } from '@neural/store';
  import type {
    Container,
    DataSource,
    LayoutSplitterNode,
    Page,
    RequestConfig,
  } from '@neural/types';
  import { storeToRefs } from 'pinia';
  import { computed, onMounted, watch } from 'vue';

  import LayoutRender from './layout/index.vue';

  defineOptions({ name: 'NeuralRender' });

  interface NeuralRenderData {
    containers?: Container[];
    layouts?: LayoutSplitterNode[];
    pages?: Page[];
    dataSources?: DataSource[];
  }

  const props = defineProps<{
    /** 宿主传入的页面数据（首次挂载时写入 store） */
    data?: NeuralRenderData;
    /** 请求配置（写入 store，统一数据源请求与表单前缀） */
    requestConfig?: RequestConfig;
  }>();

  const pageNeuralStore = usePageNeuralStore();
  const { rootLayout, selectedPage } = storeToRefs(pageNeuralStore);

  const renderLayout = computed(() => {
    return selectedPage.value
      ? pageNeuralStore.getLayout(selectedPage.value.layoutId)
      : rootLayout.value;
  });

  function initRenderData(data?: NeuralRenderData) {
    if (!data) return;
    pageNeuralStore.initData(data);
  }

  // 首次挂载写入 store（幂等：已有数据则跳过）
  onMounted(() => initRenderData(props.data));

  // props.data 后续变化时重新初始化（store 已空才会生效）
  watch(
    () => props.data,
    (val) => initRenderData(val)
  );

  // 请求配置写入 store，供数据源请求与表单前缀统一使用
  watch(
    () => props.requestConfig,
    (config) => pageNeuralStore.setRequestConfig(config ?? {}),
    { immediate: true, deep: true }
  );
</script>

<template>
  <div class="page-neural-render w-full h-full flex flex-col relative overflow-hidden">
    <LayoutRender :node="renderLayout" />
  </div>
</template>
