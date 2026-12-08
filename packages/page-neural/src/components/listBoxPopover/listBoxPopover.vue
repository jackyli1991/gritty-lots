<script setup lang="ts">
  import { defaultProps } from '@neural/data/defaultProps';
  import { nestedFormControl } from '@neural/data/form';
  import Listbox from 'primevue/listbox';
  import Popover from 'primevue/popover';
  import { useTemplateRef } from 'vue';

  import { useOverlayAppendTo } from '../../composables/useOverlayAppendTo';

  defineOptions({
    name: 'ListBoxPopover',
  });

  defineProps<{
    /** 列表选项，{ label, value } 结构（配合 defaultProps.Listbox 的 optionLabel/optionValue） */
    options: { label: string; value: any }[];
  }>();

  /** 选中值，通过 v-model 绑定 */
  const model = defineModel<string | number | undefined>();

  // 覆盖层挂载目标：独立窗口模式下渲染到新窗口内，否则为 body
  const appendTo = useOverlayAppendTo();
  const popover = useTemplateRef<InstanceType<typeof Popover>>('popover');

  // 点击触发区域（默认插槽）切换弹层
  function toggle(e: MouseEvent) {
    popover.value?.toggle(e);
  }

  // 选择后写回 v-model 并关闭弹层
  function onSelect(val: any) {
    if (val === undefined || val === null) {
      return;
    }
    model.value = val;
    popover.value?.hide();
  }
</script>

<template>
  <!-- 默认插槽：值显示区域，点击弹出选项列表 -->
  <span
    class="inline-flex cursor-pointer hover:text-(--p-primary-500) transition-colors"
    @click="toggle"
  >
    <slot />
  </span>
  <Popover
    ref="popover"
    :pt="{
      content: 'p-0!',
    }"
    :appendTo="appendTo"
  >
    <Listbox
      v-bind="defaultProps.Listbox"
      checkmark
      :pt="{
        root: 'border-none!',
      }"
      :options="options"
      :modelValue="model"
      @update:modelValue="onSelect"
      :formControl="nestedFormControl"
    />
  </Popover>
</template>
