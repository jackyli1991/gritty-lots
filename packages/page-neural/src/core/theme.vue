<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import { themeMode } from '@neural/data/theme';
  import { usePageNeuralStore } from '@neural/store';
  import vTooltip from 'primevue/tooltip';
  import { computed } from 'vue';

  const pageNeuralStore = usePageNeuralStore();

  /** 当前是否为暗色主题 */
  const isDark = computed(() => pageNeuralStore.themeMode === themeMode.dark);
</script>

<template>
  <NeuralIcon
    :name="isDark ? 'Moon' : 'Sun'"
    v-tooltip.top="{ value: isDark ? '切换到亮色' : '切换到暗色' }"
    @click="pageNeuralStore.toggleTheme()"
  />
</template>
