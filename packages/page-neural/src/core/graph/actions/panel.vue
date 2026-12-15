<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import type { GraphActionType } from '@neural/types/actions';
  import { computed, ref } from 'vue';

  import { graphActionGroups, graphActions, isActionAvailableFrom } from './index';

  defineOptions({ name: 'GraphActionsPanel' });

  const props = defineProps<{
    visible: boolean;
    position: { left: number; top: number };
    /** 发起动作的节点种类：仅展示左句柄允许该类型的动作 */
    sourceKind?: string;
  }>();
  const emit = defineEmits<{
    'update:visible': [value: boolean];
    add: [actionType: GraphActionType];
  }>();

  // 根节点：供父组件读取实际尺寸以修正贴边 / 翻转定位
  const rootEl = ref<HTMLElement | null>(null);

  // 按分类分组展示可选动作：左句柄不匹配当前节点类型的动作不展示，空分组隐藏
  const groupedActions = computed(() =>
    graphActionGroups
      .map((group) => ({
        ...group,
        actions: graphActions.filter(
          (action) => action.group === group.type && isActionAvailableFrom(action, props.sourceKind)
        ),
      }))
      .filter((group) => group.actions.length)
  );

  defineExpose({
    getSize: () =>
      rootEl.value ? { width: rootEl.value.offsetWidth, height: rootEl.value.offsetHeight } : null,
  });

  function close() {
    emit('update:visible', false);
  }

  /** 点击动作：通知父组件在当前选中按钮上追加该动作节点 */
  function handleSelect(actionType: GraphActionType) {
    emit('add', actionType);
  }
</script>

<template>
  <Transition name="graph-actions-pop">
    <div
      v-if="visible"
      ref="rootEl"
      class="graph-actions-pop absolute z-50 w-60"
      :style="{ left: position.left + 'px', top: position.top + 'px' }"
    >
      <div
        class="rounded-lg border border-gray-200 bg-white p-2 shadow-lg dark:border-gray-700 dark:bg-gray-900"
      >
        <div class="flex items-center justify-between px-1 pb-1.5">
          <div class="flex items-baseline gap-1.5">
            <span class="text-xs font-medium text-gray-800 dark:text-gray-100">可选动作</span>
            <span class="text-[10px] text-gray-400">点击添加到选中节点</span>
          </div>
          <button
            type="button"
            class="flex h-4 w-4 items-center justify-center rounded text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
            aria-label="关闭"
            @click="close"
          >
            <NeuralIcon name="X" :size="12" />
          </button>
        </div>

        <div class="flex max-h-72 flex-col gap-2.5 overflow-y-auto">
          <div v-for="group in groupedActions" :key="group.type" class="flex flex-col gap-1.5">
            <span class="px-1 text-[10px] font-medium text-gray-400 dark:text-gray-500">
              {{ group.label }}
            </span>
            <div
              v-for="action in group.actions"
              :key="action.type"
              class="flex cursor-pointer items-center gap-2 rounded-md border border-gray-100 bg-gray-50 px-2.5 py-2 transition-colors hover:border-emerald-200 hover:bg-emerald-50 dark:border-gray-700/60 dark:bg-gray-800/50 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/40"
              @click="handleSelect(action.type)"
            >
              <NeuralIcon :name="action.icon" :size="14" class="shrink-0 text-(--p-emerald-500)" />
              <div class="flex min-w-0 flex-col">
                <span class="truncate text-xs text-gray-800 dark:text-gray-100">{{
                  action.label
                }}</span>
                <span class="truncate text-[10px] text-gray-400">{{ action.description }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
  .graph-actions-pop-enter-active,
  .graph-actions-pop-leave-active {
    transition:
      opacity 0.15s ease,
      transform 0.15s ease;
  }

  .graph-actions-pop-enter-from,
  .graph-actions-pop-leave-to {
    opacity: 0;
    transform: translateX(-6px) scale(0.96);
  }
</style>
