<template>
  <component :is="ContainerAttrs" />
</template>

<script lang="ts" setup>
  import { containerSubTypes } from '@neural/data/const';
  import { usePageNeuralStore } from '@neural/store';
  import type { Component } from 'vue';
  import { computed } from 'vue';

  import TableAttrs from './table.vue';
  import TabsAttrs from './tabs.vue';

  defineOptions({ name: 'ContainerAttrs' });

  const maps: Record<string, Component> = {
    [containerSubTypes.table]: TableAttrs, // 表格容器属性编辑组件
    [containerSubTypes.tabs]: TabsAttrs, // 选项卡容器属性编辑组件
  };

  const pageNeuralStore = usePageNeuralStore();

  const container = computed(() => pageNeuralStore.selectedContainer);

  const ContainerAttrs = computed(() => {
    const subType = container.value?.subType || '';
    return maps[subType] || null;
  });
</script>
