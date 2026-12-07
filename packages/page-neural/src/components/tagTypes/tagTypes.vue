<script setup lang="ts">
  import { nestedFormControl } from '@neural/composables/useForm';
  // import { NeuralIcon } from '@neural/components';
  import { defaultProps } from '@neural/data/defaultProps';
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
  <div class="flex flex-wrap gap-2">
    <!-- <Tag
      v-for="type in SEVERITY_OPTIONS"
      :key="type.value"
      :severity="type.value"
      class="cursor-pointer"
      @click="modelValue = type.value"
    >
      <NeuralIcon v-if="modelValue === type.value" name="Check" />
      {{ type.label }}
    </Tag> -->
    <Select
      class="w-full"
      v-model="modelValue"
      v-bind="defaultProps.Select"
      :options="SEVERITY_OPTIONS"
      :form-control="nestedFormControl"
    >
      <template #value>
        <Tag v-if="modelValue" :severity="modelValue" size="small" class="-mt-1 -mb-1 w-full">{{
          label
        }}</Tag>
      </template>
    </Select>
  </div>
</template>
