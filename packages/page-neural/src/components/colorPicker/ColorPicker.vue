<template>
  <div class="inline-block" @click.stop>
    <InputColor v-model="value" :formControl="formControl" format="rgba">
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

  /**
   * 空值归一化：
   * PrimeVue InputColor 收到 null/undefined 时内部回退为默认色 #ff0000；
   * 收到空串时 hasValue 为真但解析失败，同样回退成红色。
   * 因此对外统一将空值（undefined / null / ''）视为「未选色」，
   * 保证 swatch 展示为空，而不是默认红色。
   */
  const value = computed<string | undefined>({
    get: () => model.value || undefined,
    set: (val) => {
      model.value = val ?? undefined;
    },
  });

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
