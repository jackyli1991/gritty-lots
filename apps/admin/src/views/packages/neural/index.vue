<script setup lang="ts">
  import { useClipboard } from '@vueuse/core';
  import { unref } from 'vue';

  import { initialContainers, initialDataSources, initialLayouts, initialPages } from './mockData';

  const { copy } = useClipboard();

  const renderData = {
    // containers: initialContainers,
    // layouts: initialLayouts,
    // pages: initialPages,
    dataSources: initialDataSources,
  };

  /** 保存当前布局 */
  function handleSave(data: any) {
    console.log('保存数据', data);
    const source = `
import type { Container, LayoutSplitterNode, Page, DataSource } from '@neural/types';

// 页面
export const initialPages: Page[] = ${JSON.stringify(unref(data.pages))}

// 布局
export const initialLayouts: LayoutSplitterNode[] = ${JSON.stringify(unref(data.layouts))}

// 容器
export const initialContainers: Container[] = ${JSON.stringify(unref(data.containers))}

// 数据源
export const initialDataSources: DataSource[] = ${JSON.stringify(unref(data.dataSources))}
`;
    copy(source);
  }
</script>

<template>
  <GrittyNeuralRender :data="renderData" />
  <GrittyNeuralGraph @save="handleSave" />
</template>
