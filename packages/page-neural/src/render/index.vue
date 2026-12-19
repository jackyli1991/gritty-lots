<script setup lang="ts">
  import StatusPlaceholder from '@neural/shared/components/statusPlaceholder/index.vue';
  import {
    setHttpErrorPrompt,
    setHttpResponseHandler,
    type HttpResponseHandler,
  } from '@neural/shared/http';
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
  import { useConfirm } from 'primevue/useconfirm';
  import { computed, onMounted, watch } from 'vue';

  import { CONFIRM_DIALOG_GROUP } from './actions/openConfirm';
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
    /** 自定义响应处理：返回业务数据走 resolve，返回 { status, code, message } 时统一提示并中断请求 */
    responseHandler?: HttpResponseHandler;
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

  // 自定义响应处理写入 http 模块，宿主可随时替换
  watch(
    () => props.responseHandler,
    (handler) => setHttpResponseHandler(handler),
    { immediate: true }
  );

  // 请求在组件外发起（无法 inject），统一错误提示的确认服务在此注入
  const confirm = useConfirm();
  setHttpErrorPrompt((payload) => {
    confirm.require({
      group: CONFIRM_DIALOG_GROUP,
      header: '请求错误：' + payload.code,
      message: payload.message,
      acceptLabel: '知道了',
      acceptProps: { size: 'small' },
      // 仅作错误提示，隐藏取消按钮
      rejectProps: { style: { display: 'none' } },
    });
  });
</script>

<template>
  <div class="p-neural-render w-full h-full relative">
    <PageRender v-if="renderPageId" :id="renderPageId" />
    <!-- 动作确认框 / 抽屉 / 弹窗：动作模块在组件外执行，需随渲染层常驻挂载 -->
    <ActionConfirmDialog />
    <ActionDrawer />
    <ActionDialog />
    <StatusPlaceholder
      v-if="!rootPage"
      class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
      status="rocket"
      text="浩瀚天地，大有可为"
    />
  </div>
</template>
