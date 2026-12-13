<script setup lang="ts">
  import { useClipboard } from '@vueuse/core';
  import { unref } from 'vue';

  import {
    initialContainers,
    initialDataSources,
    initialLayouts,
    initialPages,
    initialNodes,
    initialEdges,
  } from './mockData';

  const { copy } = useClipboard();

  const renderData = {
    containers: initialContainers,
    layouts: initialLayouts,
    pages: initialPages,
    dataSources: initialDataSources,
    nodes: initialNodes,
    edges: initialEdges,
  };

  /** 保存当前布局 */
  function handleSave(data: any) {
    console.log('保存数据', data);
    const source = `
import type { Container, LayoutSplitterNode, Page, DataSource, GraphNode, GraphEdge } from '@neural/types';

// 页面
export const initialPages: Page[] = ${JSON.stringify(unref(data.pages))}

// 布局
export const initialLayouts: LayoutSplitterNode[] = ${JSON.stringify(unref(data.layouts))}

// 容器
export const initialContainers: Container[] = ${JSON.stringify(unref(data.containers))}

// 数据源
export const initialDataSources: DataSource[] = ${JSON.stringify(unref(data.dataSources))}

// 节点
export const initialNodes: GraphNode[] = ${JSON.stringify(unref(data.nodes))}

// 边
export const initialEdges: GraphEdge[] = ${JSON.stringify(unref(data.edges))}
`;
    copy(source);
  }
</script>

<template>
  <GrittyNeuralRender
    :data="renderData"
    :requestConfig="{
      header: {
        accept: 'application/json, text/plain, */*',
        authorization:
          'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpYXQiOjE3OTUyNjY1OTUsIm5iZiI6MTc5NTI2NjU5NSwiZXhwIjoxODI2ODAyNTk1LCJyY29kZSI6OTI5NzA0LCJ1aWQiOjI3MDR9.QuZvKDJ1qTp46s7Xh6cUrpOPOfDWGW5VHrB8jEBK5WY',
      },
      baseUrl: '/baseUrl',
    }"
  />
  <GrittyNeuralGraph @save="handleSave" />
</template>
