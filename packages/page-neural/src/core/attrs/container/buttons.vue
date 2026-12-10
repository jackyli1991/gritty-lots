<template>
  <div class="flex flex-col gap-2 rounded-md border border-gray-200 dark:border-gray-700">
    <!-- 顶部工具条：添加按钮 -->
    <div
      class="flex shrink-0 items-center justify-between gap-2 p-2 border-b border-gray-200 dark:border-gray-700"
    >
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <!-- 搜索框：按按钮名称过滤左侧按钮列表 -->
        <InputText
          v-model="keyword"
          class="w-50 border-0! shadow-none! bg-(--p-primary-50)!"
          size="small"
          placeholder="按名称检索"
          :formControl="nestedFormControl"
        />
      </div>
      <div class="flex shrink-0 items-center gap-1">
        <!-- 选中按钮的复制 / 删除操作 -->
        <div class="flex items-center gap-0.5">
          <Button
            v-tooltip.top="{ value: '复制' }"
            text
            iconOnly
            size="small"
            :disabled="!activeAction || isLocked(activeAction)"
            @click="copyAction(activeIndex)"
          >
            <NeuralIcon name="Copy" :size="12" />
          </Button>
          <Button
            v-tooltip.top="{ value: '删除' }"
            text
            iconOnly
            size="small"
            severity="danger"
            :disabled="!activeAction || isLocked(activeAction)"
            @click="removeActionWithConfirm"
          >
            <NeuralIcon name="Trash2" :size="12" />
          </Button>
        </div>
        <Button v-tooltip.top="{ value: '添加' }" iconOnly size="small" @click="addAction">
          <NeuralIcon name="Plus" :size="14" />
        </Button>
      </div>
    </div>

    <!-- Tab 头部（PrimeVue ScrollArea 横向滚动 + 拖拽排序） -->
    <ScrollArea class="border-0! px-2">
      <ScrollAreaViewport
        class="px-0! py-0! overflow-y-hidden! rounded-md bg-gray-100 dark:bg-gray-800"
        :class="hasItemHint ? 'pt-8! pb-2!' : 'pt-2!'"
      >
        <ScrollAreaContent>
          <div
            v-if="filteredActions.length > 0"
            ref="sortableEl"
            class="flex items-center flex-nowrap gap-1"
          >
            <template v-for="action in filteredActions" :key="action.id">
              <div
                :data-sortable-item="isLocked(action) ? undefined : ''"
                class="group relative inline-block shrink-0"
                :class="{ 'cursor-grab': !isLocked(action) }"
                @click="selectAction(action)"
              >
                <slot name="item-hint" :action="action" />
                <div class="inline-block relative px-1.5 py-1 pb-3 overflow-hidden">
                  <Button
                    :label="action.content || '未命名'"
                    :severity="action.severity"
                    :variant="action.variant"
                    :rounded="action.rounded"
                    :raised="action.raised"
                    size="small"
                    :class="{ 'gap-1!': true }"
                  >
                    <NeuralIcon v-if="action.icon" :name="action.icon" :size="12" />
                    <span>{{ action.content || '未命名' }}</span>
                  </Button>
                  <!-- 推拽排序时若点击到↑按钮上，会阻止排序操作。增加此透明层以实现正常拖拽 -->
                  <div
                    v-rough-underline="activeId === action.id"
                    class="absolute top-0 left-0 right-0 bottom-2 bg-transparent z-10"
                  ></div>
                </div>
              </div>
            </template>
          </div>

          <!-- Tab 头部空态：区分"未找到匹配"和"无按钮" -->
          <div
            v-else
            class="flex w-full shrink-0 flex-col items-center gap-1 py-3 text-xs text-gray-400 dark:text-gray-500"
          >
            <NeuralIcon :name="isFiltering ? 'SearchX' : 'MousePointerClick'" :size="16" />
            <span>{{ isFiltering ? '未找到匹配的按钮' : '暂无按钮，点击右上角添加' }}</span>
          </div>
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollbar orientation="horizontal">
        <ScrollAreaHandle />
      </ScrollAreaScrollbar>
    </ScrollArea>

    <!-- 下：选中按钮的配置表单 -->
    <div class="flex flex-1 flex-col gap-2 overflow-auto px-2">
      <template v-if="activeAction">
        <NeuralForm
          :key="activeAction.id"
          :model-value="activeAction"
          :schema="actionSchema"
          :rules="actionRules"
          :columns="buttonConfig.formConfig.columns"
          @update:model-value="onActionChange"
        />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { NeuralIcon, NeuralForm } from '@neural/components';
  import type { FormItemProps } from '@neural/components/form';
  import { useSortableList } from '@neural/composables/useSortableList';
  import { useNeuralConfirm } from '@neural/core/confirmDialog.vue';
  import buttonConfig, { createButton } from '@neural/core/forms/button';
  import { generateId } from '@neural/core/utils';
  import { nodeTypes } from '@neural/data/const';
  import { nestedFormControl } from '@neural/data/form';
  import { vRoughUnderline } from '@neural/directives/roughUnderline';
  import type { ActionButton } from '@neural/types/table';
  import Button from 'primevue/button';
  import InputText from 'primevue/inputtext';
  import ScrollArea from 'primevue/scrollarea';
  import ScrollAreaContent from 'primevue/scrollareacontent';
  import ScrollAreaHandle from 'primevue/scrollareahandle';
  import ScrollAreaScrollbar from 'primevue/scrollareascrollbar';
  import ScrollAreaViewport from 'primevue/scrollareaviewport';
  import vTooltip from 'primevue/tooltip';
  import { computed, ref, useSlots, useTemplateRef, watch } from 'vue';

  defineOptions({ name: 'ButtonsAttrs' });

  const props = defineProps<{
    /** 锁定项 id：不可复制 / 删除 / 拖拽，搜索时始终展示（如系统注入的「更多」按钮） */
    lockedIds?: string[];
  }>();

  const model = defineModel<ActionButton[]>({ default: () => [] });

  /** 是否传入 item-hint 插槽：传入时为按钮上方提示预留空间 */
  const slots = useSlots();
  const hasItemHint = computed(() => Boolean(slots['item-hint']));

  /** 锁定项 id 集合 */
  const lockedSet = computed(() => new Set(props.lockedIds ?? []));

  /** 是否为锁定项 */
  function isLocked(action: ActionButton): boolean {
    return lockedSet.value.has(action.id);
  }

  /** 当前选中的按钮 id */
  const activeId = ref('');

  /** 按钮搜索关键字 */
  const keyword = ref('');

  /** 删除确认弹层 */
  const { neuralConfirm } = useNeuralConfirm();

  /** 是否处于搜索过滤状态（过滤时禁用拖拽，避免可见索引与真实索引错位） */
  const isFiltering = computed(() => keyword.value.trim().length > 0);

  /** 关键字是否命中按钮名称 */
  function matchKeyword(action: ActionButton, keywordText: string): boolean {
    return action.content?.toLowerCase().includes(keywordText) ?? false;
  }

  /** 搜索过滤后的按钮；支持空格分隔多关键字（需全部命中按钮名称），锁定项始终展示 */
  const filteredActions = computed(() => {
    const keywords = keyword.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return model.value.filter((action) => {
      if (isLocked(action)) return true;
      return keywords.every((item) => matchKeyword(action, item));
    });
  });

  /** 当前选中的按钮 */
  const activeAction = computed(
    () => model.value.find((action) => action.id === activeId.value) ?? null
  );

  /** 当前选中按钮在列表中的索引，未选中时为 -1 */
  const activeIndex = computed(() =>
    model.value.findIndex((action) => action.id === activeId.value)
  );

  /** 选中按钮的配置表单 schema */
  const actionSchema = computed<FormItemProps[]>(() => buttonConfig.formConfig.schema);

  /** 按钮配置表单校验规则 */
  const actionRules = computed(() => buttonConfig.formConfig.rules);

  /** 同步按钮配置到数组，保持 id 不变 */
  function onActionChange(value: Record<string, any> | undefined) {
    if (!value) return;
    model.value = model.value.map((action) =>
      action.id === activeId.value
        ? ({ ...action, ...value, id: action.id } as ActionButton)
        : action
    );
  }

  /** 添加新按钮并选中 */
  function addAction() {
    const action = createButton();
    model.value = [...model.value, action];
    activeId.value = action.id;
  }

  /** 选中按钮 */
  function selectAction(action: ActionButton) {
    activeId.value = action.id;
  }

  /** 复制按钮：在当前按钮后插入同配置的新按钮并选中 */
  function copyAction(index: number) {
    const source = model.value[index];
    // 锁定项由系统管理，不允许复制
    if (index < 0 || !source || isLocked(source)) return;
    const action: ActionButton = { ...source, id: generateId(nodeTypes.button) };
    const list = [...model.value];
    list.splice(index + 1, 0, action);
    model.value = list;
    activeId.value = action.id;
  }

  /** 删除按钮：先弹确认，确认后再删除 */
  function removeActionWithConfirm(event: MouseEvent) {
    const action = activeAction.value;
    // 锁定项由系统管理，不允许手动删除
    if (!action || isLocked(action)) return;
    neuralConfirm({
      target: event.currentTarget as HTMLElement,
      message: `确认删除按钮【${action.content || '未命名'}】吗？`,
      type: 'delete',
      confirm: () => removeAction(activeIndex.value),
    });
  }

  /** 删除按钮：保持选中有效项 */
  function removeAction(index: number) {
    const target = model.value[index];
    if (index < 0 || !target || isLocked(target)) return;
    const list = [...model.value];
    const [removed] = list.splice(index, 1);
    if (removed?.id === activeId.value) {
      const next = list[index] ?? list[index - 1];
      activeId.value = next?.id ?? '';
    }
    model.value = list;
  }

  /** 拖拽排序容器 */
  const sortableEl = useTemplateRef<HTMLElement>('sortableEl');

  /** 按钮拖拽排序：仅重排非锁定项，锁定项保持原位置；搜索过滤时禁用，避免索引错位 */
  useSortableList(sortableEl, {
    disabled: isFiltering,
    onMove(from, to) {
      const movable = model.value.filter((action) => !isLocked(action));
      const [moved] = movable.splice(from, 1);
      movable.splice(to, 0, moved);
      let index = 0;
      model.value = model.value.map((action) => (isLocked(action) ? action : movable[index++]));
    },
  });

  // 选中项失效（外部替换/删除）时，回退到第一项
  watch(
    () => model.value.map((action) => action.id).join(','),
    () => {
      if (activeAction.value) return;
      activeId.value = model.value[0]?.id ?? '';
    },
    { immediate: true }
  );
</script>
