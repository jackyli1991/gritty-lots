<!--
普通容器
@props id?: string
-->
<script setup lang="ts">
  import { NeuralFieldsSelect } from '@neural/components';
  import { useData } from '@neural/composables/useData';
  import type { Container } from '@neural/types';
  import { ref } from 'vue';

  defineOptions({
    name: 'PageNormalContainer',
  });

  interface ContainerProps {
    container: Container;
  }

  const props = defineProps<ContainerProps>();

  const { data } = useData(props.container);

  const modelValue = ref<string[]>([]);
</script>

<template>
  <div class="page-normal-container w-full h-full">
    <slot></slot>
    {{ data?.seller_name }}
    <NeuralFieldsSelect
      v-model="modelValue"
      selection-mode="multiple"
      size="small"
      customOption
      class="w-1/2"
      :data="data || {}"
    />
    <!-- <PageNormalContainer v-for="child in container?.children || []" :key="child" :id="child" /> -->
  </div>
</template>
