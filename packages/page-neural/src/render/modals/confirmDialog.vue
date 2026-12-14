<script setup lang="ts">
  import {
    CONFIRM_DIALOG_GROUP,
    confirmDialogClass,
    setConfirmService,
  } from '@neural/render/actions/openConfirm';
  import ConfirmDialog from 'primevue/confirmdialog';
  import type { ConfirmDialogPassThroughOptions } from 'primevue/confirmdialog';
  import { useConfirm } from 'primevue/useconfirm';
  import { computed } from 'vue';

  defineOptions({ name: 'RenderActionConfirmDialog' });

  // 动作在组件外执行，无法 inject：挂载时把确认服务实例交给动作层
  setConfirmService(useConfirm());

  /** 根节点样式：默认最小宽度 + 动作配置的自定义类名 */
  const pt = computed<ConfirmDialogPassThroughOptions>(() => ({
    root: { class: `min-w-sm ${confirmDialogClass.value}` },
    icon: { class: 'size-5!' },
    header: { class: 'p-3!' },
    content: { class: 'pl-3! pr-3! pb-3!' },
    footer: { class: 'pl-3! pr-3! pb-3!' },
  }));
</script>

<template>
  <ConfirmDialog :group="CONFIRM_DIALOG_GROUP" :pt="pt" />
</template>
