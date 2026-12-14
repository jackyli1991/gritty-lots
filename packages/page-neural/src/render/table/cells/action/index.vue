<script setup lang="ts">
  import NeuralIcon from '@neural/components/icon';
  import RenderButton from '@neural/render/materials/button.vue';
  import { MORE_ACTION_BTN_ID } from '@neural/types/table';
  import type { ActionButton, TableColumn } from '@neural/types/table';
  import Menu from 'primevue/menu';
  import type { MenuItem } from 'primevue/menuitem';
  import { computed, ref } from 'vue';

  interface Props {
    /** 当前行数据 */
    row: Record<string, unknown>;
    /** 操作列配置 */
    column: Partial<TableColumn>;
    /** 操作列按钮列表（配置层可能已注入固定 id 的「更多」按钮） */
    actionBtns: ActionButton[];
  }

  const props = defineProps<Props>();

  /** 「更多」下拉菜单引用 */
  const moreMenu = ref<InstanceType<typeof Menu> | null>(null);

  /** 操作列按钮列表 */
  const buttons = computed<ActionButton[]>(() =>
    Array.isArray(props.actionBtns) ? props.actionBtns : []
  );

  /** 配置层按固定 id 注入的「更多」按钮 */
  const moreButton = computed(
    () => buttons.value.find((btn) => btn.id === MORE_ACTION_BTN_ID) ?? null
  );

  /** 排除「更多」按钮后的真实按钮 */
  const otherButtons = computed(() => buttons.value.filter((btn) => btn.id !== MORE_ACTION_BTN_ID));

  /** 直接展示的按钮数量：未配置 / 非法值时全部直接展示 */
  const visibleCount = computed(() => {
    const count = Number(props.column.showActionCount);
    return Number.isFinite(count) && count > 0 ? count : otherButtons.value.length;
  });

  /** 直接展示的按钮 */
  const visibleButtons = computed(() => otherButtons.value.slice(0, visibleCount.value));

  /** 收进「更多」下拉的按钮 */
  const overflowButtons = computed(() => otherButtons.value.slice(visibleCount.value));

  /** 「更多」按钮展示配置：未配置时使用默认文本 / 样式 */
  const displayMoreButton = computed<ActionButton>(() => ({
    id: MORE_ACTION_BTN_ID,
    content: moreButton.value?.content || '更多',
    variant: moreButton.value?.variant ?? 'text',
    severity: moreButton.value?.severity,
    rounded: moreButton.value?.rounded,
    raised: moreButton.value?.raised,
    icon: moreButton.value?.icon,
  }));

  /** 「更多」下拉菜单项：通过 custom 字段携带原始按钮数据，供 item 插槽使用 */
  const moreItems = computed<MenuItem[]>(() =>
    overflowButtons.value.map(
      (btn) =>
        ({
          label: btn.content,
          icon: btn.icon,
          _btn: { ...btn, variant: btn.variant ?? 'text' },
        }) as MenuItem
    )
  );

  /** 打开「更多」下拉菜单 */
  function toggleMoreMenu(event: MouseEvent) {
    moreMenu.value?.toggle(event);
  }
</script>

<template>
  <span class="inline-block">
    <div class="flex flex-nowrap items-center gap-1">
      <RenderButton v-for="btn in visibleButtons" :key="btn.id" :button="btn" :data="row" />
      <!-- 超出展示数量的按钮收进「更多」下拉 -->
      <template v-if="overflowButtons.length > 0">
        <RenderButton :button="displayMoreButton" @click="toggleMoreMenu">
          <NeuralIcon name="ChevronDown" :size="12" />
        </RenderButton>
        <Menu ref="moreMenu" :model="moreItems" :pt="{ root: { class: 'min-w-auto!' } }" popup>
          <template #item="{ item, props: itemProps }">
            <RenderButton
              v-bind="itemProps.action"
              :button="item._btn as ActionButton"
              :data="row"
            />
          </template>
        </Menu>
      </template>
    </div>
  </span>
</template>
