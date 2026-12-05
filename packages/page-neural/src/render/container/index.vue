<script setup lang="ts">
  import { generateContainerStyle, generateContainerClass } from '@neural/render/utils';
  import { usePageNeuralStore } from '@neural/store';
  import { storeToRefs } from 'pinia';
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
  const { neuralGraphEditable } = storeToRefs(pageNeuralStore);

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

  // 编辑模式下当前容器是否为选中态
  const isActive = computed(
    () => neuralGraphEditable.value && pageNeuralStore.selectedContainerId === props.id
  );

  // 点击选中当前容器：仅编辑模式下生效，阻止冒泡避免父容器覆盖选中
  function handleSelect() {
    if (!neuralGraphEditable.value) return;
    pageNeuralStore.setSelectedContainerId(props.id || '');
  }
</script>

<template>
  <div
    class="page-neural-container group/editor relative"
    :class="[containerClassList, neuralGraphEditable ? 'cursor-pointer' : '']"
    :style="containerStyle"
    @click.stop="handleSelect"
  >
    <component :is="containerComponent" :container="container" />

    <!-- 编辑态描边：绝对定位覆盖在内容之上，避免被容器内部元素遮挡 -->
    <div
      v-if="neuralGraphEditable"
      class="pointer-events-none absolute inset-0 z-20 border border-transparent"
      :class="
        isActive
          ? 'border-solid border-(--p-primary-500)!'
          : 'border-dashed group-hover/editor:border-(--p-primary-500)'
      "
    />
  </div>
</template>
