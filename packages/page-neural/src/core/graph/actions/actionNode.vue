<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import { useGraphStore } from '@neural/store/graph';
  import type { GraphEntity, GraphNodeData } from '@neural/types';
  import { Handle, Position } from '@vue-flow/core';
  import vTooltip from 'primevue/tooltip';
  import { computed } from 'vue';

  import { getGraphAction } from './index';

  defineOptions({ name: 'GraphActionNode' });

  const props = defineProps<{ data: GraphNodeData }>();

  const graphStore = useGraphStore();

  // 依据 referId（动作类型）反查动作展示信息
  const entity = computed<GraphEntity | undefined>(() =>
    graphStore.getGraphEntity(props.data.referId)
  );

  // 依据 referId（动作类型）反查动作定义
  const action = computed(() => getGraphAction(props.data.referId));

  const icon = computed(() => action.value?.icon ?? 'Zap');

  /** 删除动作节点及其连线 */
  function handleRemove() {
    graphStore.removeGraphNode(props.data.nodeId);
  }
</script>

<template>
  <!-- 动作节点：由按钮节点连接动作生成，通过连线表示可执行的操作 -->
  <div class="group relative inline-flex">
    <!-- 选中态：环绕节点的动态光晕 -->
    <span
      v-if="data.selected"
      aria-hidden="true"
      class="pointer-events-none absolute -inset-1 rounded-lg bg-(--p-yellow-400)/40 opacity-70 blur-md animate-pulse"
    />

    <div
      class="relative flex items-center gap-1.5 rounded-md border border-(--p-yellow-300) bg-(--p-yellow-50) px-2 py-1 shadow-sm transition-shadow dark:border-(--p-yellow-700) dark:bg-(--p-yellow-950)"
      :class="data.selected ? 'ring-2 ring-(--p-yellow-400)' : ''"
      v-tooltip.bottom="action?.description"
    >
      <Handle id="structural-target" type="target" :position="Position.Left" />

      <NeuralIcon :name="icon" :size="12" class="shrink-0 text-(--p-yellow-500)" />
      <div class="flex min-w-0 flex-col leading-tight">
        <span class="whitespace-nowrap text-[10px] text-gray-700 dark:text-gray-200">
          {{ entity?.name }}
        </span>
      </div>
    </div>

    <!-- 删除按钮：右上角，鼠标移入节点时显示 -->
    <button
      type="button"
      class="absolute -top-2 -right-2 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white text-gray-400 opacity-0 shadow-sm transition-opacity hover:border-(--p-rose-300) hover:text-(--p-rose-500) group-hover:opacity-100 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-400"
      aria-label="删除动作"
      @pointerdown.stop
      @click.stop="handleRemove"
    >
      <NeuralIcon name="X" :size="10" />
    </button>
  </div>
</template>
