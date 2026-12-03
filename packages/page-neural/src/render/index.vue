<script setup lang="ts">
  import { usePageNeuralStore } from '@neural/store';
  import { onMounted, watch } from 'vue';

  import { initRenderData, type NeuralRenderData } from './init';
  import LayoutRender from './layout/index.vue';

  defineOptions({ name: 'NeuralRender' });

  const props = defineProps<{
    /** 宿主传入的页面数据（首次挂载时写入 store） */
    data?: NeuralRenderData;
  }>();

  const pageNeuralStore = usePageNeuralStore();

  // 首次挂载写入 store（幂等：已有数据则跳过）
  onMounted(() => initRenderData(pageNeuralStore, props.data));

  // props.data 后续变化时重新初始化（store 已空才会生效）
  watch(
    () => props.data,
    (val) => initRenderData(pageNeuralStore, val)
  );
</script>

<template>
  <div class="page-neural-render w-full h-full flex flex-col relative overflow-hidden">
    <LayoutRender :node="pageNeuralStore.activeLayout!" />
  </div>
</template>
