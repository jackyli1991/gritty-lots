<!--
抽屉容器（渲染层）
基于 PrimeVue Drawer 的基座，常驻可见、无遮罩
-->
<script setup lang="ts">
  import type { Container } from '@neural/types';
  import Drawer from 'primevue/drawer';

  defineOptions({
    name: 'PageDrawerContainer',
  });

  interface ContainerProps {
    container: Container;
  }

  defineProps<ContainerProps>();
</script>

<template>
  <Drawer
    :visible="true"
    position="right"
    :modal="false"
    :dismissable="false"
    :show-close-icon="false"
    :block-scroll="false"
    header="抽屉容器"
  >
    <div
      class="p-neural-container-drawer flex h-full items-center justify-center text-xs text-gray-400 dark:text-gray-500"
    >
      抽屉容器
    </div>
  </Drawer>
</template>
