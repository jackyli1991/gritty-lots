<template>
  <NeuralForm :data="model" v-bind="tableConfig.formConfig" />
</template>

<script setup lang="ts">
  import { NeuralForm } from '@neural/components';
  import tableConfig, { createTable } from '@neural/core/forms/table';
  import type { TableModelValue } from '@neural/types/table';
  import { isEmpty } from 'lodash-es';
  import { onMounted } from 'vue';

  /** v-model 绑定，带默认值 */
  const model = defineModel<TableModelValue>({
    default: () => createTable(),
  });

  onMounted(() => {
    // model默认传入的是空对象，此时需要先初始化
    if (isEmpty(model.value) || !model.value.columns) {
      model.value = createTable();
    }
  });
</script>
