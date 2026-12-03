<script setup lang="ts">
  // import type { MenuItem } from 'primevue/menuitem';
  // import { NeuralIcon } from '@neural/components';
  import Logo from '@neural/core/assets/logo.png';
  import DragFloat from '@neural/core/components/DragFloat.vue';

  defineOptions({ name: 'NeuralGraph' });
</script>

<template>
  <DragFloat>
    <img :src="Logo" alt="logo" width="60" height="60" draggable="false" />
  </DragFloat>
</template>
