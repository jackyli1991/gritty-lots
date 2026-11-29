<script setup lang="ts">
  import { getEnumLabel, getEnumProps } from '@neural/render/utils/common';
  import type { TableColumnRender } from '@neural/types/table';
  import Tag from 'primevue/tag';
  import vTooltip from 'primevue/tooltip';
  import { computed } from 'vue';

  import { useColumnData } from '../useColumnData';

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
      return value.filter((item) => item !== undefined && item !== null && item !== '');
    }
    if (typeof value === 'string') {
      return value
        .split(/[,，、]/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return value === undefined || value === null || value === '' ? [] : [value];
  }

  /** 每个值的展示文本与标签属性：均从枚举数据中匹配，文本未命中时回退原始值 */
  const tags = computed(() =>
    parseValues(fieldData.value).map((value) => ({
      label: getEnumLabel(data.value, value) ?? String(value),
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
      size="small"
      class="mr-1 mb-1"
      v-bind="{
        severity: props.column.severity,
        ...tag.props,
      }"
    />
    <Tag
      v-if="overflowCount > 0"
      v-tooltip.top="tooltipValue"
      :value="`+${overflowCount}`"
      size="small"
      :severity="props.column.severity"
    />
    <span>{{ suffix }}</span>
  </span>
</template>
