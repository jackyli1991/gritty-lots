<script setup lang="ts">
  import {
    cancelDialog,
    closeDialog,
    confirmDialog,
    currentData,
    dialogModel,
    dialogReferId,
    dialogVisible,
    resetDialog,
  } from '@neural/render/actions/openDialog';
  import ReferenceRender from '@neural/render/components/referenceRender/index.vue';
  import { getFieldsData } from '@neural/render/utils/common';
  import { registerTailwindClasses } from '@neural/render/utils/runtimeTailwind';
  import Button from 'primevue/button';
  import Dialog from 'primevue/dialog';
  import type { DialogPassThroughOptions } from 'primevue/dialog';
  import { computed, watch } from 'vue';

  defineOptions({ name: 'RenderActionDialog' });

  /** 弹窗显隐：关闭时只切换显隐，配置保留到关闭动画结束（after-hide）再清理 */
  const visible = computed({
    get: () => dialogVisible.value,
    set: (value: boolean) => {
      if (!value) closeDialog();
    },
  });

  const header = computed(() => getFieldsData(currentData, dialogModel.value.header));
  const subHeader = computed(() => getFieldsData(currentData, dialogModel.value.subHeader));

  /** 根节点样式：默认宽度 + 动作配置的 Tailwind 类名叠加到弹窗上 */
  const pt = computed<DialogPassThroughOptions>(() => ({
    root: { class: `w-lg max-w-[90vw] ${dialogModel.value.class ?? ''}` },
    header: { class: 'p-3!' },
    content: { class: 'p-3!' },
    footer: { class: 'p-3!' },
  }));

  /** 关闭 / 确认按钮：未配置时默认展示 */
  const showCloseBtn = computed(() => dialogModel.value.showCloseIcon ?? true);
  const showConfirmBtn = computed(() => dialogModel.value.showConfirmBtn ?? true);
  const hasFooter = computed(() => showCloseBtn.value || showConfirmBtn.value);

  /** 设计态配置的动态 Tailwind 类名：运行时编译成样式后实时生效 */
  watch(
    () => dialogModel.value.class,
    (classNames) => registerTailwindClasses(classNames),
    { immediate: true }
  );
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :position="dialogModel.position || 'center'"
    :pt="pt"
    modal
    dismissableMask
    @after-hide="resetDialog"
  >
    <template #header>
      <div class="flex flex-col gap-0.5">
        <span v-if="header" class="text-base font-medium">{{ header }}</span>
        <span v-if="subHeader" class="text-xs text-gray-400 dark:text-gray-500">
          {{ subHeader }}
        </span>
      </div>
    </template>

    <div class="p-neural-action-dialog relative h-full">
      <ReferenceRender :reference-id="dialogReferId" />
    </div>

    <template v-if="hasFooter" #footer>
      <div class="flex justify-end gap-4">
        <Button
          v-if="showCloseBtn"
          :label="dialogModel.closeBtnText || '关闭'"
          severity="secondary"
          outlined
          size="small"
          @click="cancelDialog"
        />
        <Button
          v-if="showConfirmBtn"
          :label="dialogModel.confirmBtnText || '确认'"
          :severity="dialogModel.confirmSeverity || 'primary'"
          size="small"
          @click="confirmDialog"
        />
      </div>
    </template>
  </Dialog>
</template>
