<script setup lang="ts">
  import LayoutRender from '@neural/render/layout/index.vue';
  import { fetchPageDataSource, provideReferenceContext, stableHash } from '@neural/shared/query';
  import { usePageNeuralStore } from '@neural/store';
  import type { LayoutSplitterNode, Page } from '@neural/types';
  import { storeToRefs } from 'pinia';
  import { computed, watch } from 'vue';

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

  /** 页面级立即调用的数据源；其余数据源在首次被 @page 引用时才加载 */
  const immediateSources = computed(() =>
    (renderPage.value?.props?.dataSourceList ?? []).filter((item) => item.immediate)
  );

  watch(
    [() => renderPage.value?.id, () => stableHash(immediateSources.value)],
    ([pageId]) => {
      if (!pageId) return;
      immediateSources.value.forEach((item) => {
        void fetchPageDataSource(pageId, item, { preferCache: true });
      });
    },
    { immediate: true }
  );

  // 向下提供当前页面 id，供后代 @page 解析；嵌套引用页会各自覆盖为自身 id
  provideReferenceContext(() => ({ pageId: renderPage.value?.id }));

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
