<script setup lang="ts">
  import { generateContainerStyle, generateContainerClass } from '@neural/render/utils';
  import { injectedReferenceContext, provideReferenceContext } from '@neural/shared/query';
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

  // 向下提供当前容器 id 供后代 @current 解析，并继承祖先 pageId；
  // 嵌套容器以自身 id 覆盖，保证 @current 指向最近宿主容器。
  const parentContext = injectedReferenceContext();
  provideReferenceContext(() => ({
    ...parentContext(),
    containerId: props.id || undefined,
  }));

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
    class="p-neural-container relative"
    :class="[containerClassList, neuralGraphEditable ? 'cursor-pointer' : '']"
    :style="containerStyle"
    @click.stop="handleSelect"
  >
    <component :is="containerComponent" :container="container" />

    <!-- 编辑态描边：绝对定位覆盖在内容之上，避免被容器内部元素遮挡 -->
    <div
      v-if="neuralGraphEditable"
      class="p-neural-container-outline pointer-events-none absolute inset-0 z-20 border border-transparent transition-colors"
      :class="isActive ? 'border-solid border-2 border-(--p-primary-500)!' : 'border-dashed'"
    />
  </div>
</template>

<style scoped>
  /*
 * 编辑态 hover 描边只高亮「当前鼠标所在的最深层容器」。
 *
 * 不能直接用 group-hover：它编译为 `.group\\/editor:hover &`，属于「任意祖先」语义；
 * 而 CSS :hover 天然冒泡到所有祖先。嵌套时 hover 子容器会让所有外层容器同时亮边。
 *
 * :not(:has(.p-neural-container:hover)) 表示「自身内部没有别的容器也处于 hover」，
 * 即自身是最深的那个容器；外层容器因为内部有 hover 容器而被排除。
 * 选中态（isActive）用 Tailwind 的 !important 类，优先级高于这里，保持常亮。
 */
  .p-neural-container:hover:not(:has(.p-neural-container:hover)) > .p-neural-container-outline {
    border-color: var(--p-primary-500);
  }
</style>
