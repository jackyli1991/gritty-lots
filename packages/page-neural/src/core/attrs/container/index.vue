<template>
  <component :is="ContainerAttrs" />
</template>

<script lang="ts" setup>
  import { usePageNeuralStore } from '@neural/store';
  import { useContainerStore } from '@neural/store/container';
  import type { Component } from 'vue';
  import { computed } from 'vue';

  import TableAttrs from './table.vue';

  defineOptions({ name: 'ContainerAttrs' });

  const maps: Record<string, Component> = {
    table: TableAttrs,
  };

  const pageNeuralStore = usePageNeuralStore();
  const containerStore = useContainerStore();

  const container = computed(() =>
    pageNeuralStore.getContainer(containerStore.activeContainerId || '')
  );

  const ContainerAttrs = computed(() => {
    const subType = container.value?.subType || '';
    return maps[subType] || null;
  });
</script>
