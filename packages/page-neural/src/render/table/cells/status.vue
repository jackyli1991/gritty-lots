<script setup lang="ts">
  import type { TableColumn } from '@neural/types/table';
  // import { computed } from 'vue';

  import { useColumnData } from '../useColumnData';

  interface Props {
    /** 当前行数据 */
    row: Record<string, unknown>;
    /** 当前列配置 */
    column: TableColumn;
  }

  const props = defineProps<Props>();

  const { fieldData } = useColumnData(
    () => props.row,
    () => props.column
  );
</script>

<template>
  <div class="inline-block">
    {{ fieldData }}
  </div>
</template>
