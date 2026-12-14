<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import { usePageNeuralStore } from '@neural/store';
  import { useGraphStore } from '@neural/store/graph';
  import type { GraphEntity, GraphNodeData } from '@neural/types';
  import { computed } from 'vue';

  import { getGraphAction } from '../actions';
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

  // 嵌套的子节点数量：窗口类动作带确认按钮子节点，需要分组框包住两者
  const childCount = computed(
    () => pageNeuralStore.nodes.filter((node) => node.parentNode === props.data.nodeId).length
  );

  // 分组框宽度：覆盖动作节点卡片与右侧的确认按钮
  const shellStyle = computed(() => (childCount.value ? { width: '300px' } : {}));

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
        :handles="action?.handles"
      />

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
  </div>
</template>
