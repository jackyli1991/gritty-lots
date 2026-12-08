<template>
  <div class="inline-block" @click.stop>
    <InputColor
      :modelValue="value"
      @update:modelValue="syncModel"
      :formControl="effectiveFormControl"
      format="rgba"
    >
      <InputColorSwatch @click="handleClick" :class="['cursor-pointer', sizeClass]">
        <InputColorTransparencyGrid />
        <InputColorSwatchBackground />
      </InputColorSwatch>
      <Popover ref="op" :appendTo="appendTo">
        <div class="w-50 space-y-2">
          <InputColorArea>
            <InputColorAreaBackground />
            <InputColorAreaHandle />
          </InputColorArea>
          <InputColorSlider>
            <InputColorTransparencyGrid />
            <InputColorSliderTrack />
            <InputColorSliderHandle />
          </InputColorSlider>
          <InputColorSlider channel="alpha">
            <InputColorTransparencyGrid />
            <InputColorSliderTrack />
            <InputColorSliderHandle />
          </InputColorSlider>
          <div class="flex items-center gap-2">
            <InputColorInput channel="hex" class="flex-1" fluid />
            <InputColorEyeDropper iconOnly severity="secondary" variant="outlined">
              <template #default>
                <NeuralIcon name="Pipette" />
              </template>
            </InputColorEyeDropper>
          </div>
        </div>
      </Popover>
    </InputColor>
  </div>
</template>

<script lang="ts" setup>
  import { nestedFormControl } from '@neural/data/form';
  import { useDebounceFn } from '@vueuse/core';
  import InputColor from 'primevue/inputcolor';
  import InputColorArea from 'primevue/inputcolorarea';
  import InputColorAreaBackground from 'primevue/inputcolorareabackground';
  import InputColorAreaHandle from 'primevue/inputcolorareahandle';
  import InputColorEyeDropper from 'primevue/inputcoloreyedropper';
  import InputColorInput from 'primevue/inputcolorinput';
  import InputColorSlider from 'primevue/inputcolorslider';
  import InputColorSliderHandle from 'primevue/inputcolorsliderhandle';
  import InputColorSliderTrack from 'primevue/inputcolorslidertrack';
  import InputColorSwatch from 'primevue/inputcolorswatch';
  import InputColorSwatchBackground from 'primevue/inputcolorswatchbackground';
  import InputColorTransparencyGrid from 'primevue/inputcolortransparencygrid';
  import Popover from 'primevue/popover';
  import type { DefineComponent } from 'vue';
  import { computed, useTemplateRef } from 'vue';

  import { useOverlayAppendTo } from '../../composables/useOverlayAppendTo';
  import NeuralIcon from '../icon';

  interface Props {
    size?: 'small' | 'default' | 'large';
    formControl?: Record<string, any>;
  }

  const props = withDefaults(defineProps<Props>(), {
    size: 'default',
  });

  const model = defineModel<string>();

  /** 防抖写回外部 v-model，避免拖动取色时高频触发父级更新 */
  const syncModel = useDebounceFn((val: string | undefined) => {
    model.value = val ?? undefined;
  }, 300);

  /**
   * 隔离内部 InputColor 的 PrimeVue Form 注册：
   * InputColor 默认会从注入的 $pcFormField 继承 name 并自行写回 FormField，
   * 这会绕过外层 @update:modelValue 的防抖链路，并让 defineModel 的 localValue
   * 在防抖触发前就被 prop 回流成新值，最终被 Vue useModel 判定为「值未变化」而跳过 emit。
   * 统一强制 novalidate，值只经 defineModel → 外层 handleChange 写回。
   */
  const effectiveFormControl = computed<Record<string, any>>(() => ({
    ...props.formControl,
    ...nestedFormControl,
  }));

  /**
   * 空值归一化：
   * PrimeVue InputColor 收到 null/undefined 时内部回退为默认色 #ff0000；
   * 收到空串时 hasValue 为真但解析失败，同样回退成红色。
   * 因此对外统一将空值（undefined / null / ''）视为「未选色」，
   * 保证 swatch 展示为空，而不是默认红色。
   */
  const value = computed<string | undefined>(() => model.value || undefined);

  /** 根据 size 属性映射 swatch 尺寸类名 */
  const sizeClass = computed(() => {
    switch (props.size) {
      case 'small':
        return 'w-5! h-5!';
      case 'large':
        return 'w-9! h-9!';
      default:
        return 'w-7! h-7!';
    }
  });
  const op = useTemplateRef<DefineComponent<typeof Popover>>('op');

  // 独立窗口模式下把覆盖层渲染到新窗口内，未提供时保持默认 body
  const appendTo = useOverlayAppendTo();

  const handleClick = (e: MouseEvent) => {
    op.value?.toggle(e);
  };
</script>
