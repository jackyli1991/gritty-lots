<script setup lang="ts">
  import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@vue-flow/core';
  import { computed } from 'vue';

  defineOptions({ name: 'GraphDataLinkEdge' });

  const props = defineProps<EdgeProps>();

  // 与默认边一致的贝塞尔路径，并取路径中点作为类型标签位置
  const layout = computed(() => {
    const [path, labelX, labelY] = getBezierPath({
      sourceX: props.sourceX,
      sourceY: props.sourceY,
      sourcePosition: props.sourcePosition,
      targetX: props.targetX,
      targetY: props.targetY,
      targetPosition: props.targetPosition,
    });
    return { path, labelX, labelY };
  });

  /** 标签展示数据模型获取方式 */
  const modeLabel = computed(() => {
    const mode = (props.data as { mode?: string } | undefined)?.mode;
    if (mode === 'source') return '数据源';
    if (mode === 'reference') return '引用';
    if (mode === 'custom') return '自定义';
    return '';
  });
</script>

<template>
  <!-- 数据模型引用边：虚线本体 -->
  <BaseEdge :id="id" :path="layout.path" :marker-end="markerEnd" :style="style" />

  <!-- 虚线中点：圆角长方形标签，展示数据模型类型 -->
  <EdgeLabelRenderer>
    <div
      v-if="modeLabel"
      class="pointer-events-none absolute select-none rounded-sm bg-(--p-rose-500) px-1.5 py-0.5 text-[10px] leading-none text-(--p-rose-50) shadow-sm"
      :style="{
        transform: `translate(-50%, -50%) translate(${layout.labelX}px, ${layout.labelY}px)`,
      }"
    >
      {{ modeLabel }}
    </div>
  </EdgeLabelRenderer>
</template>
