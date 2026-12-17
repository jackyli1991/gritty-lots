<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import { usePageNeuralStore } from '@neural/store';
  import { useGraphStore } from '@neural/store/graph';
  import type { GraphEntity, GraphNodeData } from '@neural/types';
  import { computed } from 'vue';

  import { getGraphAction } from '../actions';
  import { BUTTON_GAP, BUTTON_HEIGHT, BUTTON_TOP, SHELL_WIDTH } from '../config';
  import BaseNode from './baseNode.vue';

  defineOptions({ name: 'GraphActionNode' });

  const props = defineProps<{ data: GraphNodeData }>();

  const pageNeuralStore = usePageNeuralStore();
  const graphStore = useGraphStore();

  // 依据 referId（动作类型）反查动作展示信息
  const entity = computed<GraphEntity | undefined>(() =>
    graphStore.getGraphEntity(props.data.referId)
  );

  // 依据 referId（动作类型）反查动作定义
  const action = computed(() => getGraphAction(props.data.referId));

  const icon = computed(() => action.value?.icon ?? 'Zap');

  // 嵌套的子节点数量：窗口类动作带确认 / 取消按钮子节点，需要分组框包住
  const childCount = computed(
    () =>
      pageNeuralStore.nodes.filter(
        (node) => node.parentNode === props.data.nodeId && node.referId.includes(props.data.nodeId)
      ).length
  );

  // 分组框尺寸：宽度覆盖动作节点卡片与右侧子按钮，多个子按钮时高度需容纳纵向排列
  const shellStyle = computed(() => {
    if (!childCount.value) return {};
    const height = BUTTON_TOP + childCount.value * (BUTTON_GAP + BUTTON_HEIGHT) - BUTTON_GAP;
    return {
      width: SHELL_WIDTH + 'px',
      ...(childCount.value > 1 ? { height: `${height}px` } : {}),
    };
  });

  /** 删除动作节点及其连线 */
  function handleRemove() {
    graphStore.removeGraphNode(props.data.nodeId);
  }
</script>

<template>
  <!-- 动作节点：由按钮节点连接动作生成，通过连线表示可执行的操作 -->
  <div class="group relative" :style="shellStyle">
    <!-- 分组背景：把动作节点与其确认按钮子节点框在一起 -->
    <div
      v-if="childCount"
      aria-hidden="true"
      class="pointer-events-none absolute -inset-2 rounded-xl border border-dashed border-gray-200 bg-gray-50/70 dark:border-gray-700 dark:bg-gray-800/40"
    />

    <div v-if="entity" class="relative w-56">
      <BaseNode
        :entity="entity"
        :referenced="data.referenced"
        :connected="data.connected"
        :selected="data.selected"
        :icon="icon"
        theme="yellow"
        :showTypeLabel="false"
        :handles="action?.handles"
        :drag-handles="action?.handleDragConnect"
      />

      <!-- 删除按钮：右上角，鼠标移入节点时显示 -->
      <button
        type="button"
        class="absolute -top-2 -right-2 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border bg-white shadow-sm border-(--p-rose-400) text-(--p-rose-500)"
        aria-label="删除动作"
        @pointerdown.stop
        @click.stop="handleRemove"
      >
        <NeuralIcon name="X" :size="10" />
      </button>
    </div>
  </div>
</template>
