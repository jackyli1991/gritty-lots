<template>
  <NeuralForm :data="model" v-bind="tabsConfig.formConfig" />
</template>

<script setup lang="ts">
  import { NeuralForm } from '@neural/components';
  import tabsConfig, { createTabs } from '@neural/core/forms/tabs';
  import type { TabsModelValue } from '@neural/types/tabs';
  import { onMounted } from 'vue';

  /** v-model 绑定，带默认值 */
  const model = defineModel<TabsModelValue>({
    default: () => createTabs(),
  });

  onMounted(() => {
    // model默认传入的是空对象，此时需要先初始化
    // if (!model.value.columns) {
    //   model.value = createTabs();
    // }
  });
</script>
