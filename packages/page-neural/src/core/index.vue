<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import { useModal } from '@neural/composables/userModal';
  import Logo from '@neural/core/assets/logo.png';
  import DragFloat from '@neural/core/components/DragFloat.vue';
  import { formMaps } from '@neural/core/forms';
  import ContainerToolbar from '@neural/core/toolbars/container.vue';
  import PageToolbar from '@neural/core/toolbars/page.vue';
  import { usePageNeuralStore } from '@neural/store';
  import { useLayoutStore } from '@neural/store/layout';
  import { usePageStore } from '@neural/store/page';
  import { storeToRefs } from 'pinia';
  import Toast from 'primevue/toast';
  import { nextTick, ref, provide } from 'vue';

  import ConfirmDialog from './confirmDialog.vue';
  import Layout from './layout/index.vue';
  import LayersTogger from './layout/layers-togger.vue';
  import Layers from './layout/layers.vue';
  import MiniMaps from './layout/mini-maps.vue';
  /* oxlint-disable import/no-unassigned-import */
  import './tableCells/register';

  defineOptions({ name: 'NeuralGraph' });

  const emit = defineEmits(['save']);

  const pageNeuralStore = usePageNeuralStore();
  const pageStore = usePageStore();
  const layoutStore = useLayoutStore();
  // 工具条展开即进入编辑模式；解锁布局后全屏展示布局编辑器
  const { neuralGraphEditable } = storeToRefs(pageNeuralStore);
  const { activePage } = storeToRefs(pageStore);
  const { layoutEditorVisible, layersVisible } = storeToRefs(layoutStore);

  const { openModal, ModalEl } = useModal({
    formMaps,
  });

  // 向所有后代容器组件注入打开弹窗的方法，避免各层级重复创建弹窗实例
  provide('neural-modal', openModal);

  const floatRef = ref<InstanceType<typeof DragFloat> | null>(null);

  /** 设置编辑模式：展开 / 收起后重新测量尺寸，避免贴边时超出视口 */
  function setEditable(editable: boolean) {
    pageStore.startGraph(editable);
    void nextTick(() => floatRef.value?.refreshSize());
  }

  /** 切换编辑模式 */
  function toggleExpanded() {
    setEditable(!neuralGraphEditable.value);
    // 切换编辑模式时，清空选中的容器 id
    if (!neuralGraphEditable.value) pageNeuralStore.setSelectedContainerId('');
  }

  /** 保存当前布局 */
  function handleSave() {
    const data = {
      layouts: pageNeuralStore.layouts,
      nodes: pageNeuralStore.nodes,
      edges: pageNeuralStore.edges,
      containers: pageNeuralStore.containers,
      pages: pageNeuralStore.pages,
      dataSources: pageNeuralStore.dataSources,
    };
    emit('save', data);
  }
</script>

<template>
  <DragFloat ref="floatRef">
    <div class="flex items-center">
      <!-- Logo：始终显示；展开时悬浮于 32px 工具条之上 -->
      <button
        type="button"
        class="relative z-10 shrink-0 bg-black overflow-hidden rounded-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] transition-transform duration-150 hover:scale-105 active:scale-95"
        @click="toggleExpanded"
      >
        <img :src="Logo" alt="logo" width="50" height="50" draggable="false" class="block" />
      </button>

      <!-- 展开工具条：固定 32px 高，左端被 Logo 覆盖形成悬浮层叠效果 -->
      <Transition name="toolbar">
        <div
          v-if="neuralGraphEditable"
          class="-ml-7 flex h-9 items-center gap-4 rounded-full pl-9 pr-4 shadow-[0_18px_45px_-10px_rgba(0,0,0,0.75)] ring-1 ring-white/10 backdrop-blur-md"
        >
          <!-- 页面工具条 -->
          <PageToolbar />
          <template v-if="activePage?.layoutLock">
            <span class="mx-1 h-4 w-px bg-black/15" />
            <!-- 容器工具条 -->
            <ContainerToolbar />
            <span class="mx-1 h-4 w-px bg-black/15" />
          </template>
          <!-- 图层与属性面板切换按钮 -->
          <LayersTogger />
          <!-- 保存按钮 -->
          <NeuralIcon name="Save" @click="handleSave" />
        </div>
      </Transition>
    </div>
  </DragFloat>

  <!-- 页面布局编辑器：解锁布局后全屏覆盖页面（z-40 低于悬浮工具条 z-50，仍可再次锁定） -->
  <Layout v-if="layoutEditorVisible" />
  <!-- 右下角图层与属性面板：左侧图层树，右侧选中节点属性 -->
  <div
    v-show="neuralGraphEditable && layersVisible"
    class="absolute right-2 bottom-2 z-100 flex items-end gap-2"
  >
    <!-- 布局缩略图：固定尺寸卡片，内容等比填充 -->
    <div
      v-if="layoutStore.activeLayout"
      class="h-30 w-40 shrink-0 overflow-hidden rounded border border-gray-300 bg-white shadow-md dark:border-gray-700 dark:bg-gray-900"
    >
      <MiniMaps :node="layoutStore.activeLayout!" />
    </div>
    <div
      v-if="layoutStore.activeLayout"
      class="max-h-[70vh] min-w-md overflow-y-auto rounded border border-gray-300 bg-white p-2 shadow-md dark:border-gray-700 dark:bg-gray-900"
    >
      <Layers :node="layoutStore.activeLayout!" />
    </div>
  </div>
  <!-- 所有modal落地 -->
  <component :is="ModalEl" />
  <!-- 所有confirm dialog落地 -->
  <ConfirmDialog />
  <!-- 所有toast落地 -->
  <Toast />
</template>

<style scoped>
  /* 工具条展开 / 收起过渡 */
  .toolbar-enter-active,
  .toolbar-leave-active {
    transition:
      opacity 180ms ease,
      transform 180ms ease;
  }

  .toolbar-enter-from,
  .toolbar-leave-to {
    opacity: 0;
    transform: translateX(-6px);
  }
</style>
