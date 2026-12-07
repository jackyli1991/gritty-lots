<template>
  <Buttons :model-value="model" :locked-ids="[MORE_ACTION_BTN_ID]" @update:model-value="applyList">
    <template #item-hint="{ action }">
      <!-- 固定指引：说明「更多」之后的按钮将在下拉中展示 -->
      <span
        v-if="action.id === MORE_ACTION_BTN_ID"
        class="pointer-events-none absolute -top-7 left-full whitespace-nowrap text-xs text-gray-400 border-b border-gray-400 dark:text-gray-500 before:pointer-events-none before:absolute before:top-full before:-left-8 before:h-4 before:w-8 before:rounded-tl-lg before:border-t before:border-l before:border-gray-400 before:content-['']"
      >
        【{{ action.content }}】后面的按钮在下拉中展示
      </span>
    </template>
  </Buttons>
</template>

<script setup lang="ts">
  import { createButton } from '@neural/core/forms/button';
  import { MORE_ACTION_BTN_ID } from '@neural/types/table';
  import { computed, useAttrs, watch } from 'vue';

  import Buttons from './buttons.vue';

  defineOptions({ name: 'ActionAttrs' });

  type ActionModel = ReturnType<typeof createButton>;

  const model = defineModel<ActionModel[]>({ default: () => [] });

  /** 透传的表单值，用于读取操作列配置中的展示按钮数量 */
  const attrs = useAttrs();

  /** 配置的展示按钮数量：未配置 / 非法值时为 0（不限制，不注入「更多」） */
  const showActionCount = computed(() => {
    const formValues = attrs.formValues as Record<string, any> | undefined;
    const n = Number(formValues?.actionColumnConfig?.showActionCount);
    return Number.isFinite(n) && n > 0 ? n : 0;
  });

  /** 构造「更多」按钮：结构与普通按钮完全一致，仅 id 固定 */
  function createMoreAction(): ActionModel {
    const action = createButton();
    action.id = MORE_ACTION_BTN_ID;
    action.content = '更多';
    return action;
  }

  /** 按展示数量同步「更多」按钮：真实按钮数 > 展示数时插入到展示数量索引处，否则移除；保留已有「更多」的配置 */
  function withMore(list: ActionModel[]): ActionModel[] {
    const real = list.filter((action) => action.id !== MORE_ACTION_BTN_ID);
    const existingMore =
      list.find((action) => action.id === MORE_ACTION_BTN_ID) ??
      model.value.find((action) => action.id === MORE_ACTION_BTN_ID) ??
      null;
    if (showActionCount.value > 0 && real.length > showActionCount.value) {
      // 「更多」插入到展示数量对应的索引位置，可视化标记截断点
      const insertAt = Math.min(showActionCount.value, real.length);
      const result = [...real];
      result.splice(insertAt, 0, existingMore ?? createMoreAction());
      return result;
    }
    return real;
  }

  /** 用最新的真实按钮列表重写 model（自动注入 / 移除「更多」） */
  function applyList(list: ActionModel[]) {
    model.value = withMore(list);
  }

  // 展示按钮数量变化（含初始化）时，重新注入 / 移除「更多」
  watch(showActionCount, () => applyList(model.value), { immediate: true });
</script>
