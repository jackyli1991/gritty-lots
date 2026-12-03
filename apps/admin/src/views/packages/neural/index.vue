<script setup lang="ts">
  import { initialContainers, initialDataSources, initialLayouts, initialPages } from './mockData';

  const renderData = {
    containers: initialContainers,
    layouts: initialLayouts,
    pages: initialPages,
    dataSources: initialDataSources,
  };
</script>

<template>
  <GrittyNeuralRender :data="renderData" />
  <GrittyNeuralGraph />
</template>
