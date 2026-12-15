<script setup lang="ts">
  import { usePageNeuralStore } from '@neural/store';
  import type {
    Container,
    DataSource,
    GraphEdge,
    GraphNode,
    LayoutSplitterNode,
    Page,
    RequestConfig,
  } from '@neural/types';
  import { storeToRefs } from 'pinia';
  import { computed, onMounted, watch } from 'vue';

  import ActionConfirmDialog from './modals/confirmDialog.vue';
  import ActionDialog from './modals/dialog.vue';
  import ActionDrawer from './modals/drawer.vue';
  import PageRender from './page/index.vue';

  defineOptions({ name: 'NeuralRender' });

  interface NeuralRenderData {
    containers?: Container[];
    layouts?: LayoutSplitterNode[];
    pages?: Page[];
    dataSources?: DataSource[];
    /** 图节点：按钮点击等动作按节点 / 边关系推导 */
    nodes?: GraphNode[];
    /** 图边：source / target 均为 nodeId */
    edges?: GraphEdge[];
  }

  const props = defineProps<{
    /** 宿主传入的页面数据（首次挂载时写入 store） */
    data?: NeuralRenderData;
    /** 请求配置（写入 store，统一数据源请求与表单前缀） */
    requestConfig?: RequestConfig;
  }>();

  const pageNeuralStore = usePageNeuralStore();
  const { selectedPageId, rootPage } = storeToRefs(pageNeuralStore);

  const renderPageId = computed<string | undefined>(() => {
    if (selectedPageId.value) {
      return selectedPageId.value;
    }
    return rootPage.value?.id;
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
  <div class="p-neural-render w-full h-full relative">
    <PageRender v-if="renderPageId" :id="renderPageId" />
    <!-- 动作确认框 / 抽屉 / 弹窗：动作模块在组件外执行，需随渲染层常驻挂载 -->
    <ActionConfirmDialog />
    <ActionDrawer />
    <ActionDialog />
  </div>
</template>
