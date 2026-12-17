<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import { useGraphStore } from '@neural/store/graph';
  import {
    BaseEdge,
    EdgeLabelRenderer,
    getBezierPath,
    Position,
    type EdgeProps,
  } from '@vue-flow/core';
  import { computed, ref } from 'vue';

  defineOptions({ name: 'GraphActionLinkEdge' });

  const props = defineProps<EdgeProps>();

  const graphStore = useGraphStore();

  /** 鼠标是否停留在连线 / 删除按钮上：两者任一命中即展示删除图标 */
  const hovered = ref(false);
  // 连线与按钮之间存在间隙，离开后延迟隐藏，避免移动过程中图标闪烁消失
  let hideTimer: number | undefined;

  function showDelete() {
    window.clearTimeout(hideTimer);
    hovered.value = true;
  }

  function scheduleHide() {
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      hovered.value = false;
    }, 150);
  }

  // 与默认边一致的贝塞尔路径，并取路径中点作为文字标签位置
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

  const path = computed(() => layout.value.path);

  /** 连线文字：与结构引用边一致，由画布层按引用关系写入 data.label */
  const label = computed(() => (props.data as { label?: string } | undefined)?.label ?? '');

  /** 删除图标位置：贴近终点并沿连线向内偏移，避免压住箭头 */
  const deletePosition = computed(() => {
    const gap = 12;
    const { targetX, targetY } = props;
    switch (props.targetPosition) {
      case Position.Left:
        return { x: targetX - gap, y: targetY };
      case Position.Right:
        return { x: targetX + gap, y: targetY };
      case Position.Top:
        return { x: targetX, y: targetY - gap };
      default:
        return { x: targetX, y: targetY + gap };
    }
  });

  /** 删除该条拖拽生成的引用连线 */
  function handleRemove() {
    graphStore.removeGraphEdge(props.id);
  }
</script>

<template>
  <!-- 拖拽引用边本体：沿用动作节点的黄色主题 -->
  <BaseEdge :id="id" :path="path" :marker-end="markerEnd" :style="style" />

  <!-- 透明加粗路径：仅用于捕获连线上的鼠标移入 / 移出 -->
  <path
    :d="path"
    fill="none"
    stroke="transparent"
    :stroke-width="14"
    pointer-events="stroke"
    class="vue-flow__edge-interaction"
    @mouseenter="showDelete"
    @mouseleave="scheduleHide"
  />

  <!-- 中点文字 + 终点删除按钮（悬停连线时出现，点击删除该引用） -->
  <EdgeLabelRenderer>
    <div
      v-if="label"
      class="pointer-events-none absolute select-none rounded-sm bg-(--p-content-background) px-1 py-0.5 text-[10px] leading-none text-(--p-text-muted-color)"
      :style="{
        transform: `translate(-50%, -50%) translate(${layout.labelX}px, ${layout.labelY}px)`,
      }"
    >
      {{ label }}
    </div>

    <button
      v-if="hovered"
      type="button"
      class="nodrag nopan absolute flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border bg-white shadow-sm border-(--p-rose-400) text-(--p-rose-500)"
      :style="{
        transform: `translate(-50%, -50%) translate(${deletePosition.x}px, ${deletePosition.y}px)`,
        pointerEvents: 'all',
      }"
      aria-label="删除引用"
      @mouseenter="showDelete"
      @mouseleave="scheduleHide"
      @click.stop="handleRemove"
    >
      <NeuralIcon name="X" :size="10" />
    </button>
  </EdgeLabelRenderer>
</template>
