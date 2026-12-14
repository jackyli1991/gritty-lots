<script setup lang="ts">
  import { NeuralIcon, NeuralForm } from '@neural/components';
  import { formMaps } from '@neural/core/graph/forms';
  import { nodeTypes } from '@neural/data/const';
  import StatusPlaceholder from '@neural/shared/components/statusPlaceholder/index.vue';
  import { usePageNeuralStore } from '@neural/store';
  import type { GraphEntity, FormOptions } from '@neural/types';
  import Tag from 'primevue/tag';
  import { computed } from 'vue';

  import { getGraphAction } from './actions';
  import { DEFAULT_ICON, TONE_CLASSES, TYPE_THEME, type NodeTheme } from './config';

  defineOptions({ name: 'NodeAttrsPopup' });

  const props = defineProps<{
    visible: boolean;
    /** 当前选中节点的实体展示信息 */
    entity?: GraphEntity;
    /** 当前选中节点的画布 id */
    nodeId?: string;
  }>();
  const emit = defineEmits<{
    'update:visible': [value: boolean];
  }>();

  const pageNeuralStore = usePageNeuralStore();

  const theme = computed<NodeTheme>(() => TYPE_THEME[props.entity?.type ?? 'page'] ?? 'emerald');
  const tone = computed(() => TONE_CLASSES[theme.value]);

  const icon = computed(() => {
    const entity = props.entity;
    if (!entity) return DEFAULT_ICON.page;
    if (entity.type === 'button') return entity.button?.icon || DEFAULT_ICON.button;
    if (entity.type === 'action') return getGraphAction(entity.id)?.icon || DEFAULT_ICON.action;
    return DEFAULT_ICON[entity.type];
  });

  // 节点表单配置, 仅展示动作节点的属性
  const nodeFormConfig = computed<FormOptions | null>(() => {
    const { type, id } = props.entity || {};
    if (type !== nodeTypes.action || !id) return null;
    return formMaps[id]?.formConfig || null;
  });

  // 当前选中的节点数据
  const activeNode = computed(() => pageNeuralStore.getNode(props.nodeId || ''));

  function close() {
    emit('update:visible', false);
  }
</script>

<template>
  <Transition name="node-attrs-pop">
    <div
      v-if="visible && entity"
      class="node-attrs-popup absolute right-4 bottom-4 top-4 z-50 flex w-85 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white/95 shadow-2xl ring-1 ring-black/5 backdrop-blur-sm dark:border-gray-700 dark:bg-gray-900/95 dark:ring-white/5"
      role="dialog"
      aria-label="节点属性"
    >
      <!-- 标题栏：展示当前节点的图标、类型、名称与 id -->
      <header
        class="flex shrink-0 items-center justify-between gap-2 border-b border-gray-100 px-3 py-2.5 dark:border-gray-800"
      >
        <div class="flex min-w-0 items-center gap-2">
          <NeuralIcon :name="icon!" :size="16" class="shrink-0" :class="tone.icon" />
          <div class="flex min-w-0 flex-col gap-0.5">
            <div class="flex min-w-0 items-center gap-1.5">
              <Tag
                :value="entity.typeLabel"
                :severity="tone.severity"
                class="shrink-0 px-1 py-0 text-[10px]"
              />
              <span class="truncate text-xs font-medium text-gray-800 dark:text-gray-100">{{
                entity.name
              }}</span>
              <span class="truncate font-mono text-[12px] text-gray-400">{{ entity.id }}</span>
            </div>
            <span class="truncate font-mono text-[11px] text-gray-400">{{
              entity.subTypeLabel
            }}</span>
          </div>
        </div>
        <button
          type="button"
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
          aria-label="关闭"
          @click="close"
        >
          <NeuralIcon name="X" :size="12" />
        </button>
      </header>

      <!-- 属性明细 -->
      <div class="flex-1 overflow-auto p-2">
        <NeuralForm
          v-if="nodeFormConfig"
          :key="nodeId"
          v-bind="nodeFormConfig"
          :data="activeNode?.data"
        />
        <StatusPlaceholder
          v-else
          class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
          text="暂无配置信息"
        />
      </div>
    </div>
  </Transition>
</template>

<style scoped>
  .node-attrs-pop-enter-active,
  .node-attrs-pop-leave-active {
    transition:
      opacity 0.18s ease,
      transform 0.18s ease;
  }

  .node-attrs-pop-enter-from,
  .node-attrs-pop-leave-to {
    opacity: 0;
    transform: translateX(10px) scale(0.98);
  }
</style>
