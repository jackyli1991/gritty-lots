<template>
  <div class="status-placeholder flex items-center justify-center flex-col gap-4">
    <img :src="Img" alt="" class="w-32 h-32" />
    <div class="text-center text-xs text-gray-400 dark:text-gray-500">{{ text }}</div>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';

  import configurationImg from './configuration.png';
  import emptyImg from './empty.png';
  import rocketImg from './rocket.png';
  import searchImg from './search.png';

  const maps: Record<string, string> = {
    empty: emptyImg,
    configuration: configurationImg,
    search: searchImg,
    rocket: rocketImg,
  };

  const props = defineProps({
    status: {
      type: String,
      default: 'empty',
    },
    text: {
      type: String,
      default: '无数据',
    },
  });

  const Img = computed<string>(() => maps[props.status]);
</script>

<style scoped lang="scss">
  .status-placeholder {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
  }
</style>
