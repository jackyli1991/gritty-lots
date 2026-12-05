<script setup lang="ts">
  import { usePageNeuralStore } from '@neural/store';
  import type { Container, DataSource, LayoutSplitterNode, Page } from '@neural/types';
  import { onMounted, watch } from 'vue';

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
  }>();

  const pageNeuralStore = usePageNeuralStore();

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
</script>

<template>
  <div class="page-neural-render w-full h-full flex flex-col relative overflow-hidden">
    <LayoutRender :node="pageNeuralStore.rootLayout" />
  </div>
</template>
