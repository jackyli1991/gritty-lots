<script setup lang="ts">
  import { getEnumLabel, getEnumProps } from '@neural/render/utils/common';
  import type { TableColumnRender } from '@neural/types/table';
  import Tag from 'primevue/tag';
  import vTooltip from 'primevue/tooltip';
  import { computed } from 'vue';

  import { useColumnData } from '../../useColumnData';

  interface Props {
    /** 当前行数据 */
    row: Record<string, unknown>;
    /** 当前列配置 */
    column: TableColumnRender;
  }

  const props = defineProps<Props>();

  const { fieldData, prefix, suffix } = useColumnData(
    () => props.row,
    () => props.column
  );

  // 列数据源由表格容器统一预取并通过 column.options 注入，单元格只读该数据
  const data = computed(() => props.column.options ?? null);

  /** 拆分多值字段：数组原样使用，字符串兼容逗号/顿号拼接，其他非空值视为单值 */
  function parseValues(value: unknown): unknown[] {
    if (Array.isArray(value)) {
      return value
        .map((item) => {
          // 数组项为对象时，依次取 label、name 字段作为展示值
          if (item !== null && typeof item === 'object' && !Array.isArray(item)) {
            const record = item as Record<string, unknown>;
            return record.label ?? record.name;
          }
          return item;
        })
        .filter((item) => item !== undefined && item !== null && item !== '');
    }
    if (typeof value === 'string') {
      return value
        .split(/[,，、]/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return value === undefined || value === null || value === '' ? [] : [value];
  }

  /** 自定义枚举标签类型映射：[{ value: '1', severity: 'info' }] */
  const severityMaps = computed<{ value?: unknown; severity?: string }[]>(() =>
    Array.isArray(props.column.severityMaps)
      ? (props.column.severityMaps as { value?: unknown; severity?: string }[])
      : []
  );

  /** 列默认标签类型（severityMaps 未命中时回退） */
  const defaultSeverity = computed(() => props.column.defaultSeverity as string | undefined);

  /**
   * 按枚举值匹配标签类型：统一转字符串比较，兼容枚举值数字与字符串混用；空值不参与匹配
   */
  function resolveSeverity(value: unknown): string | undefined {
    const matched =
      value == null
        ? undefined
        : severityMaps.value.find(
            (item) => item?.value != null && String(item.value) === String(value)
          );
    return matched?.severity ?? defaultSeverity.value;
  }

  /** 每个值的展示文本、标签类型与其余属性：均从枚举数据中匹配，文本未命中时回退原始值 */
  const tags = computed(() =>
    parseValues(fieldData.value).map((value) => ({
      label: getEnumLabel(data.value, value) ?? String(value),
      severity: resolveSeverity(value),
      props: getEnumProps(data.value, value) ?? {},
    }))
  );

  /** 最大显示数量：未配置或非法时不限制（Infinity） */
  const maxTags = computed(() => {
    const n = Number(props.column.maxTags);
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : Infinity;
  });

  /** 实际展示的标签 */
  const visibleTags = computed(() => tags.value.slice(0, maxTags.value));

  /** 超出最大数量的标签数 */
  const overflowCount = computed(() => Math.max(tags.value.length - maxTags.value, 0));

  /** 全部标签文本，+n 标签悬停时展示 */
  const allLabels = computed(() => tags.value.map((tag) => tag.label).join('、'));

  /** 缓存 tooltip 配置的稳定引用，避免内联对象字面量导致递归更新 */
  const tooltipValue = computed(() => {
    const value = allLabels.value ?? '';
    return value ? { value: String(value), autoHide: false } : undefined;
  });
</script>

<template>
  <span v-if="!tags.length" class="text-gray-400">-</span>
  <span v-else>
    <span>{{ prefix }}</span>
    <Tag
      v-for="(tag, index) in visibleTags"
      :key="index"
      :value="tag.label"
      :severity="tag.severity"
      size="small"
      class="mr-1 mb-1"
      v-bind="tag.props"
    />
    <Tag
      v-if="overflowCount > 0"
      v-tooltip.top="tooltipValue"
      :value="`+${overflowCount}`"
      size="small"
      :severity="defaultSeverity"
    />
    <span>{{ suffix }}</span>
  </span>
</template>
