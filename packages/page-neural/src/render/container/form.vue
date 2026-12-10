<!--
表单容器（渲染层）
基于 @primevue/forms 的基座，仅渲染壳子，字段渲染后续实现
-->
<script setup lang="ts">
  import type { Container } from '@neural/types';
  import { Form } from '@primevue/forms';

  defineOptions({
    name: 'PageFormContainer',
  });

  interface ContainerProps {
    container: Container;
  }

  defineProps<ContainerProps>();
</script>

<template>
  <Form class="p-neural-container-form flex h-full w-full flex-col" :initial-values="{}">
    <div class="flex flex-1 items-center justify-center text-xs text-gray-400 dark:text-gray-500">
      表单容器
    </div>
  </Form>
</template>
