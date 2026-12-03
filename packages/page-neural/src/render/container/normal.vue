<!--
普通容器（渲染层）
直接展示容器内子节点，当前为占位实现
-->
<script setup lang="ts">
  import type { Container } from '@neural/types';

  defineOptions({
    name: 'PageNormalContainer',
  });

  interface ContainerProps {
    container: Container;
  }

  defineProps<ContainerProps>();
</script>

<template>
  <div class="page-normal-container w-full h-full">
    <slot></slot>
  </div>
</template>
