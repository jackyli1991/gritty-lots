<script setup lang="ts">
  import { useLayoutStore } from '@neural/store/layout';

  import RenderLayout from './renderLayout.vue';

  const layoutStore = useLayoutStore();
</script>

<template>
  <div class="absolute bg-white z-40 w-full h-full left-0 top-0">
    <RenderLayout :node="layoutStore.activeLayout!" />
  </div>
</template>
