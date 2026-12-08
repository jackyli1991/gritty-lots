<script setup lang="ts">
  import { defaultProps } from '@neural/data/defaultProps';
  import { nestedFormControl } from '@neural/data/form';
  import { SEVERITY_OPTIONS } from '@neural/data/options';
  import Select from 'primevue/select';
  import Tag from 'primevue/tag';
  import { computed } from 'vue';

  const modelValue = defineModel<string>('modelValue', {
    default: 'primary',
  });

  const label = computed(() => {
    const type = SEVERITY_OPTIONS.find((item) => item.value === modelValue.value);
    return type?.label || modelValue.value;
  });
</script>

<template>
  <Select
    class="w-full"
    v-model="modelValue"
    v-bind="defaultProps.Select"
    :options="SEVERITY_OPTIONS"
    checkmark
    :form-control="nestedFormControl"
  >
    <template #value>
      <Tag v-if="modelValue" :severity="modelValue" size="small" class="-mt-1 -mb-1 w-full">{{
        label
      }}</Tag>
    </template>
    <template #option="{ option }">
      <Tag :severity="option.value" size="small" class="w-full">{{ option.label }}</Tag>
    </template>
  </Select>
</template>
