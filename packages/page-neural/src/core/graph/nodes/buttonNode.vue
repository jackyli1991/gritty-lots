<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import { useGraphStore } from '@neural/store/graph';
  import type { GraphEntity, GraphNodeData } from '@neural/types';
  import { Handle, Position } from '@vue-flow/core';
  import Button from 'primevue/button';
  import vTooltip from 'primevue/tooltip';
  import { computed } from 'vue';

  defineOptions({ name: 'GraphButtonNode' });

  const props = defineProps<{ data: GraphNodeData }>();

  const graphStore = useGraphStore();

  // 依据 referId 反查按钮（表格容器的页面按钮 / 操作按钮）展示信息
  const entity = computed<GraphEntity | undefined>(() =>
    graphStore.getGraphEntity(props.data.referId)
  );

  /** 按钮节点未配置拖拽连线方向，连接校验恒为不通过 */
  function rejectConnection(): boolean {
    return false;
  }
</script>

<template>
  <!-- 按钮节点基座：以 PrimeVue Button 作为节点本体，嵌套在表格容器节点内 -->
  <div class="relative inline-flex">
    <!-- 选中态：环绕节点的动态光晕 -->
    <span
      v-if="data.selected"
      aria-hidden="true"
      class="pointer-events-none absolute -inset-1.5 rounded-lg bg-(--p-emerald-400)/40 opacity-70 blur-md animate-pulse"
    />

    <div class="relative rounded-md" :class="data.selected ? 'ring-2 ring-(--p-emerald-400)' : ''">
      <!-- 动作连接从按钮右侧引出 -->
      <Handle
        id="structural-source"
        type="source"
        :position="Position.Right"
        :connectable-start="false"
        :is-valid-connection="rejectConnection"
      />

      <Button
        v-tooltip.top="entity?.tips"
        :severity="entity?.button?.severity"
        :variant="entity?.button?.variant"
        :rounded="entity?.button?.rounded"
        :raised="entity?.button?.raised"
        size="small"
        class="p-neural-button gap-1!"
      >
        <NeuralIcon v-if="entity?.button?.icon" :name="entity.button.icon" :size="12" />
        <span class="whitespace-nowrap">{{ entity?.name }}</span>
      </Button>
    </div>
  </div>
</template>
