<script setup lang="ts">
  import { getEnumLabel } from '@neural/render/utils/common';
  import type { TableColumnRender } from '@neural/types/table';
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

  /** 自定义状态映射项：[{ value: 1, color: '#58bc58', animation: true }] */
  interface StatusMapItem {
    value?: unknown;
    color?: string;
    animation?: boolean;
  }

  const statusMaps = computed<StatusMapItem[]>(() =>
    Array.isArray(props.column.statusMaps) ? (props.column.statusMaps as StatusMapItem[]) : []
  );

  // 状态样式：优先从 statusMaps 中匹配颜色与动画，未命中时不显示颜色和动画
  const statusProps = computed<{ color?: string; animation: boolean }>(() => {
    const current = fieldData.value;
    // 统一转字符串比较，兼容枚举值数字与字符串混用；空值不参与匹配
    const matched =
      current == null
        ? undefined
        : statusMaps.value.find(
            (item) => item?.value != null && String(item.value) === String(current)
          );
    return {
      color: matched?.color,
      animation: matched?.animation === true,
    };
  });
</script>

<template>
  <div
    class="inline-flex items-center gap-1.5 border border-gray-200 dark:border-gray-700 rounded-full px-2 py-1 leading-none"
  >
    <span class="relative size-1.5 shrink-0">
      <!-- 背景脉冲层：从中心向外扩大发散 -->
      <span
        v-if="statusProps.animation"
        class="absolute inset-0 rounded-full animate-status-pulse"
        :class="statusProps.color ? '' : 'bg-gray-400 dark:bg-gray-600'"
        :style="statusProps.color ? { backgroundColor: statusProps.color } : {}"
      />
      <!-- 前景静态圆点 -->
      <span
        class="absolute inset-0 rounded-full"
        :class="statusProps.color ? '' : 'bg-gray-400 dark:bg-gray-600'"
        :style="statusProps.color ? { backgroundColor: statusProps.color } : undefined"
      />
    </span>
    <span class="truncate text-[12px]">{{ text }}</span>
  </div>
</template>

<style scoped>
  /* 状态圆点脉冲环：从中心向外放大发散，渐隐 */
  .animate-status-pulse {
    animation: status-pulse-ring 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite;
    transform-origin: center;
  }

  @keyframes status-pulse-ring {
    0% {
      transform: scale(1);
      opacity: 0.4;
    }
    100% {
      transform: scale(2.5);
      opacity: 0;
    }
  }
</style>
