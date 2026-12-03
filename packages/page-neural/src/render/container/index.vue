<script setup lang="ts">
  import { generateContainerStyle, generateContainerClass } from '@neural/render/utils';
  import { usePageNeuralStore } from '@neural/store';
  import type { Component } from 'vue';
  import { computed } from 'vue';

  import DrawerContainer from './drawer.vue';
  import FormContainer from './form.vue';
  import NormalContainer from './normal.vue';
  import TableContainer from './table.vue';
  import TabsContainer from './tabs.vue';

  defineOptions({
    name: 'PageNeuralRenderContainer',
  });

  interface ContainerProps {
    id?: string;
  }

  const pageNeuralStore = usePageNeuralStore();

  const props = defineProps<ContainerProps>();

  // 容器子类型 → 基座组件；字符串 :is 未注册时会退化为原生标签，必须显式映射
  const CONTAINER_COMPONENTS: Record<string, Component> = {
    normal: NormalContainer,
    table: TableContainer,
    form: FormContainer,
    tabs: TabsContainer,
    drawer: DrawerContainer,
  };

  const container = computed(() => pageNeuralStore.getContainer(props.id || ''));

  // 未登记子类型（如 root）统一回退普通容器
  const containerComponent = computed(
    () => CONTAINER_COMPONENTS[container.value?.subType ?? 'normal'] ?? NormalContainer
  );

  const containerStyle = computed(() => generateContainerStyle(container.value?.props || {}));

  const containerClassList = computed(() => generateContainerClass(container.value?.props || {}));
</script>

<template>
  <div class="page-neural-container relative" :class="containerClassList" :style="containerStyle">
    <component :is="containerComponent" :container="container" />
  </div>
</template>
