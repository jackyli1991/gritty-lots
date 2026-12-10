<script setup lang="ts">
  import { useFetchData } from '@neural/composables/useData';
  import LayoutRender from '@neural/render/layout/index.vue';
  import { usePageNeuralStore } from '@neural/store';
  import type { LayoutSplitterNode, Page } from '@neural/types';
  import { storeToRefs } from 'pinia';
  import { computed } from 'vue';

  defineOptions({ name: 'NeuralPage' });

  const props = defineProps<{
    id?: string; // 页面ID
  }>();

  const pageNeuralStore = usePageNeuralStore();
  const { rootLayout } = storeToRefs(pageNeuralStore);

  // 渲染页面
  const renderPage = computed<Page | undefined>(() =>
    props.id ? pageNeuralStore.getPage(props.id) : undefined
  );
  useFetchData(renderPage.value);

  // 页面渲染布局
  const renderLayout = computed<LayoutSplitterNode | undefined>(() => {
    if (renderPage.value && renderPage.value.layoutId) {
      const layout = pageNeuralStore.getLayout(renderPage.value.layoutId);
      return layout;
    }
    return rootLayout.value;
  });
</script>

<template>
  <div class="p-neural-page w-full h-full relative">
    <LayoutRender :node="renderLayout" />
  </div>
</template>
