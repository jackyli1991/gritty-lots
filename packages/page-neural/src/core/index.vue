<script setup lang="ts">
  import { Save, X } from '@lucide/vue';
  import { useModal } from '@neural/composables/userModal';
  import Logo from '@neural/core/assets/logo.png';
  import DragFloat from '@neural/core/components/DragFloat.vue';
  import { formMaps } from '@neural/core/forms';
  import ContainerToolbar from '@neural/core/toolbars/container.vue';
  import PageToolbar from '@neural/core/toolbars/page.vue';
  import { usePageNeuralStore } from '@neural/store';
  import { useLayoutStore } from '@neural/store/layout';
  import { storeToRefs } from 'pinia';
  import Toast from 'primevue/toast';
  import { nextTick, ref, provide } from 'vue';

  import ConfirmDialog from './confirmDialog.vue';
  import Layout from './layout/index.vue';
  import LayersTogger from './layout/layers-togger.vue';
  import Layers from './layout/layers.vue';
  import MiniMaps from './layout/mini-maps.vue';

  defineOptions({ name: 'NeuralGraph' });

  const pageNeuralStore = usePageNeuralStore();
  const layoutStore = useLayoutStore();
  // 工具条展开即进入编辑模式；解锁布局后全屏展示布局编辑器
  const { neuralGraphEditable, layoutEditorVisible } = storeToRefs(pageNeuralStore);
  const { layersVisible } = storeToRefs(layoutStore);

  const { openModal, ModalEl } = useModal({
    formMaps,
    store: pageNeuralStore,
  });

  // 向所有后代容器组件注入打开弹窗的方法，避免各层级重复创建弹窗实例
  provide('neural-modal', openModal);

  const floatRef = ref<InstanceType<typeof DragFloat> | null>(null);

  /** 右侧工具组（可被 right 插槽整体替换） */
  const rightTools = [{ icon: Save, label: '保存' }];

  /** 设置编辑模式：展开 / 收起后重新测量尺寸，避免贴边时超出视口 */
  function setEditable(editable: boolean) {
    pageNeuralStore.setNeuralGraphEditable(editable);
    void nextTick(() => floatRef.value?.refreshSize());
  }

  /** 切换编辑模式 */
  function toggleExpanded() {
    setEditable(!neuralGraphEditable.value);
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
          class="-ml-7 flex h-9 items-center gap-1 rounded-full bg-gray-950/95 pl-9 pr-1.5 shadow-[0_18px_45px_-10px_rgba(0,0,0,0.75)] ring-1 ring-white/10 backdrop-blur-md"
        >
          <!-- 关闭按钮：位于工具条最左侧 -->
          <button
            type="button"
            title="收起"
            class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/70 transition-colors duration-150 hover:bg-white/15 hover:text-white"
            @click="setEditable(false)"
          >
            <X :size="16" />
          </button>

          <div class="flex items-center gap-1">
            <slot name="left">
              <!-- 页面工具条：页面切换 + 平铺操作按钮，可被 left 插槽整体替换 -->
              <PageToolbar />
            </slot>
          </div>

          <!-- 容器工具条：选中容器时自动出现 -->
          <ContainerToolbar />

          <span class="mx-1 h-4 w-px bg-white/15" />

          <div class="flex items-center gap-1">
            <slot name="right">
              <!-- 图层与属性面板切换按钮 -->
              <LayersTogger />
              <button
                v-for="tool in rightTools"
                :key="tool.label"
                type="button"
                :title="tool.label"
                class="flex h-7 w-7 items-center justify-center rounded-full text-white/70 transition-colors duration-150 hover:bg-white/15 hover:text-white"
              >
                <component :is="tool.icon" :size="16" />
              </button>
            </slot>
          </div>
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
      v-if="pageNeuralStore.activeLayout"
      class="h-30 w-40 shrink-0 overflow-hidden rounded border border-gray-300 bg-white shadow-md dark:border-gray-700 dark:bg-gray-900"
    >
      <MiniMaps :node="pageNeuralStore.activeLayout!" />
    </div>
    <div
      v-if="pageNeuralStore.activeLayout"
      class="max-h-[70vh] min-w-md overflow-y-auto rounded border border-gray-300 bg-white p-2 shadow-md dark:border-gray-700 dark:bg-gray-900"
    >
      <Layers :node="pageNeuralStore.activeLayout!" />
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
