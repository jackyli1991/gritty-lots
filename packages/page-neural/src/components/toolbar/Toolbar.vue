<script setup lang="ts">
  import NeuralIcon from '@neural/components/icon';
  import { isNumber } from 'lodash-es';
  import Button from 'primevue/button';
  import type { MenuItem } from 'primevue/menuitem';
  import OverlayBadge from 'primevue/overlaybadge';
  import SplitButton from 'primevue/splitbutton';
  import vTooltip from 'primevue/tooltip';
  import { computed, h } from 'vue';

  import type { ToolbarDropdownItem, ToolbarItem } from './index';

  defineOptions({
    name: 'NeuralToolbar',
  });

  const props = defineProps<{
    /**
     * 二维数组：外层为按钮组，内层为组内按钮
     */
    data: ToolbarItem[][];
    /**
     * 是否显示按钮标签
     */
    showLabel?: boolean;
    /**
     * 是否禁用所有按钮
     */
    disabled?: boolean;
  }>();

  const emit = defineEmits<{
    (e: 'click', key: string): void;
  }>();

  // 过滤空组与无 key 的占位项，空数组组不渲染（也不产生多余分隔符）
  const visibleGroups = computed(() =>
    props.data.map((g) => (g || []).filter((it) => it && it.key)).filter((g) => g.length)
  );

  // 为带下拉的项构造 SplitButton 的 model，command 闭包绑定 key
  function buildModel(list: ToolbarDropdownItem[] = []): MenuItem[] {
    return list
      .filter((d) => d && d.key && !d.hidden)
      .map((d) => ({
        ...d,
        command: () => emit('click', d.key),
      }));
  }

  function handleClick(key: string) {
    emit('click', key);
  }

  // 渲染图标和标签，带圆点提示
  function renderIcon(item: ToolbarItem) {
    const icon = item.icon
      ? h(NeuralIcon, {
          class: 'hover:text-(--p-primary-500)',
          name: item.icon,
          size: 14,
          color: item.color,
        })
      : null;

    const label = props.showLabel || item.showLabel ? item.label : '';

    const iconPlusLabel = h('span', { class: 'flex items-center gap-1 text-nowrap' }, [
      icon,
      label,
    ]);

    const isDotNumber = isNumber(item.dot);
    const pt = {
      root: {
        style: {
          '--p-button-badge-size': isDotNumber ? '12px' : '6px',
          '--p-badge-dot-size': isDotNumber ? '12px' : '6px',
        },
      },
    };

    return item.dot
      ? h(
          OverlayBadge,
          {
            severity: 'danger',
            size: 'small',
            value: isNumber(item.dot) ? item.dot : undefined,
            pt,
          },
          {
            default: () => iconPlusLabel,
          }
        )
      : iconPlusLabel;
  }
</script>

<template>
  <div class="flex flex-col gap-1 text-gray-500">
    <div class="neural-toolbar flex items-center gap-1">
      <slot name="prefix"></slot>
      <template v-for="(group, gi) in visibleGroups" :key="gi">
        <div class="flex items-center gap-px bg-white rounded-md">
          <template v-for="(item, ii) in group" :key="item.key ?? `${gi}-${ii}`">
            <!-- 带下拉：PrimeVue SplitButton -->
            <SplitButton
              v-if="item.dropdownList?.length"
              v-tooltip.top="!(showLabel || item.showLabel) ? item.label : ''"
              :model="buildModel(item.dropdownList)"
              :disabled="disabled || item.disabled || item.hidden"
              :label="showLabel || item.showLabel ? item.label : ''"
              text
              size="small"
              severity="secondary"
              @click="handleClick(item.key)"
            >
              <template #icon>
                <NeuralIcon
                  class="hover:text-(--p-primary-500)"
                  v-if="item.icon"
                  :name="item.icon"
                  :size="14"
                />
              </template>
              <template #menuitemicon="scope">
                <NeuralIcon
                  class="hover:text-(--p-primary-500)"
                  v-if="scope.item.icon"
                  :name="scope.item.icon as string"
                  :size="14"
                />
              </template>
            </SplitButton>
            <!-- 普通按钮：PrimeVue Button -->
            <Button
              v-else
              v-if="!item.hidden"
              v-tooltip.top="!(showLabel || item.showLabel) ? item.label : ''"
              text
              size="small"
              variant="text"
              severity="secondary"
              v-bind="item"
              :disabled="disabled || item.disabled || item.hidden"
              :iconOnly="!(showLabel || item.showLabel)"
              @click="handleClick(item.key)"
            >
              <component :is="renderIcon(item)" />
            </Button>
          </template>
        </div>
      </template>
      <slot name="suffix"></slot>
    </div>
  </div>
</template>
