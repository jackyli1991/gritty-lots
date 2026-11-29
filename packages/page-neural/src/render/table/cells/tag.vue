<script setup lang="ts">
  import { getEnumLabel, getEnumProps } from '@neural/render/utils/common';
  import type { TableColumnRender } from '@neural/types/table';
  import Tag from 'primevue/tag';
  import { computed } from 'vue';

  import { useColumnData } from '../useColumnData';

  interface Props {
    /** 当前行数据 */
    row: Record<string, unknown>;
    /** 当前列配置 */
    column: TableColumnRender;
  }

  const props = defineProps<Props>();

  const { fieldData } = useColumnData(
    () => props.row,
    () => props.column
  );

  // 列数据源由表格容器统一预取并通过 column.options 注入，单元格只读该数据
  const data = computed(() => props.column.options ?? null);

  /** 列绑定字段的展示文本：从枚举数据（label/value）中匹配，未命中时回退原始值 */
  const text = computed(() => {
    return getEnumLabel(data.value, fieldData.value) ?? String(fieldData.value);
  });

  // 标签属性：枚举数据中指定的类型优先，未指定时回退列上的默认类型
  const tagProps = computed<Record<string, unknown>>(() => {
    return {
      severity: props.column.severity,
      ...getEnumProps(data.value, fieldData.value),
    };
  });
</script>

<template>
  <Tag :value="text" size="small" v-bind="tagProps" />
</template>
