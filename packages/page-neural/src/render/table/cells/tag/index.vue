<script setup lang="ts">
  import { getEnumLabel } from '@neural/render/utils/common';
  import type { TableColumnRender } from '@neural/types/table';
  import Tag from 'primevue/tag';
  import { computed } from 'vue';

  import { useColumnData } from '../../useColumnData';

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

  /** 自定义枚举标签类型映射：[{ value: '1', severity: 'info' }] */
  const severityMaps = computed<{ value?: unknown; severity?: string }[]>(() =>
    Array.isArray(props.column.severityMaps)
      ? (props.column.severityMaps as { value?: unknown; severity?: string }[])
      : []
  );

  // 标签属性
  // 优先从 severityMaps: [{ value: '1', severity: 'info' }] 中匹配，未命中时回退的默认类型defaultSeverity
  const tagProps = computed<Record<string, unknown>>(() => {
    const current = fieldData.value;
    // 统一转字符串比较，兼容枚举值数字与字符串混用；空值不参与匹配
    const matched =
      current == null
        ? undefined
        : severityMaps.value.find(
            (item) => item?.value != null && String(item.value) === String(current)
          );
    return {
      severity: matched?.severity ?? props.column.defaultSeverity,
    };
  });
</script>

<template>
  <Tag :value="text" size="small" v-bind="tagProps" />
</template>
