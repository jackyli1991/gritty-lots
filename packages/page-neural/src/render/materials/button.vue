<script setup lang="ts">
  import NeuralIcon from '@neural/components/icon';
  import type { ActionButton } from '@neural/types/table';
  import Button from 'primevue/button';

  defineOptions({ name: 'RenderButton' });

  defineProps<{
    /** 按钮配置 */
    button: ActionButton;
  }>();
</script>

<template>
  <Button
    :severity="button.severity"
    :variant="button.variant"
    :rounded="button.rounded"
    :raised="button.raised"
    size="small"
    class="p-neural-button gap-1!"
  >
    <NeuralIcon v-if="button.icon" :name="button.icon" :size="12" />
    <span>{{ button.content }}</span>
    <slot />
  </Button>
</template>
