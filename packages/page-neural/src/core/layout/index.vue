<script setup lang="ts">
  import { usePageNeuralStore } from '@neural/store';

  import RenderLayout from './renderLayout.vue';

  const pageNeuralStore = usePageNeuralStore();
</script>

<template>
  <div class="absolute bg-white z-40 w-full h-full left-0 top-0">
    <RenderLayout :node="pageNeuralStore.activeLayout!" />
  </div>
</template>
