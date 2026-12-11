<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import type { GraphEntity } from '@neural/types';
  import { Handle, Position } from '@vue-flow/core';
  import Tag from 'primevue/tag';

  defineOptions({ name: 'GraphBaseNode' });

  defineProps<{
    entity: GraphEntity;
    referenced: boolean;
    icon: string;
  }>();
</script>

<template>
  <!-- 公共节点基座：所有类型节点共用外观，样式统一在此调整 -->
  <div
    class="w-56 rounded-lg border bg-white shadow-sm dark:bg-gray-900"
    :class="
      referenced
        ? 'border-gray-300 dark:border-gray-600'
        : 'border-dashed border-gray-300 opacity-60 dark:border-gray-600'
    "
  >
    <Handle type="target" :position="Position.Left" />

    <div class="flex items-center gap-2 border-b border-gray-100 px-3 py-2 dark:border-gray-800">
      <NeuralIcon :name="icon" :size="14" class="shrink-0 text-(--p-primary-500)" @click.stop />
      <Tag :value="entity.typeLabel" severity="secondary" class="shrink-0 px-1 py-0 text-[10px]" />
      <span class="truncate text-xs font-medium text-gray-800 dark:text-gray-100">
        {{ entity.name }}
      </span>
    </div>

    <div class="flex flex-col gap-1 px-3 py-2">
      <span class="truncate font-mono text-[10px] text-gray-400">{{ entity.id }}</span>
      <span
        v-if="entity.subTypeLabel"
        class="truncate text-[10px] text-gray-500 dark:text-gray-400"
      >
        {{ entity.subTypeLabel }}
      </span>
      <span v-if="entity.description" class="truncate text-[10px] text-gray-500 dark:text-gray-400">
        {{ entity.description }}
      </span>
      <span v-if="!referenced" class="truncate text-[10px] text-gray-400">未被引用</span>
    </div>

    <Handle type="source" :position="Position.Right" />
  </div>
</template>
