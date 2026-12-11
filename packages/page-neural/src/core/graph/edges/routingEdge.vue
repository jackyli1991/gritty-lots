<script setup lang="ts">
  import { BaseEdge, useVueFlow, type EdgeProps } from '@vue-flow/core';
  import { computed } from 'vue';

  import { computeAvoidingPath } from '../routing';

  defineOptions({ name: 'GraphRoutingEdge' });

  const props = defineProps<EdgeProps>();

  const { nodes } = useVueFlow();

  // 以所有节点当前包围盒为障碍，计算绕开节点的连线路径
  const path = computed(() =>
    computeAvoidingPath(
      { x: props.sourceX, y: props.sourceY },
      { x: props.targetX, y: props.targetY },
      nodes.value.map((node) => ({
        x: node.computedPosition.x,
        y: node.computedPosition.y,
        width: node.dimensions.width,
        height: node.dimensions.height,
      }))
    )
  );
</script>

<template>
  <BaseEdge :id="id" :path="path" :marker-end="markerEnd" :style="style" />
</template>
