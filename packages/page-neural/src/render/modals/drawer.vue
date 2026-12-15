<script setup lang="ts">
  import {
    cancelDrawer,
    closeDrawer,
    confirmDrawer,
    drawerModel,
    drawerVisible,
    currentData,
    resetDrawer,
  } from '@neural/render/actions/openDrawer';
  import Button from 'primevue/button';
  import Drawer from 'primevue/drawer';
  import type { DrawerPassThroughOptions } from 'primevue/drawer';
  import { computed } from 'vue';

  defineOptions({ name: 'RenderActionDrawer' });

  /** 抽屉显隐：关闭时只切换显隐，配置保留到关闭动画结束（after-hide）再清理 */
  const visible = computed({
    get: () => drawerVisible.value,
    set: (value: boolean) => {
      if (!value) closeDrawer();
    },
  });

  /** 根节点样式：动作配置的 Tailwind 类名叠加到抽屉上 */
  const pt = computed<DrawerPassThroughOptions>(() => ({
    root: { class: drawerModel.value.class },
    header: { class: 'p-3!' },
    content: { class: 'p-3!' },
    footer: { class: 'p-3!' },
  }));

  /** 关闭 / 确认按钮：未配置时默认展示 */
  const showCloseBtn = computed(() => drawerModel.value.showCloseIcon ?? true);
  const showConfirmBtn = computed(() => drawerModel.value.showConfirmBtn ?? true);
  const hasFooter = computed(() => showCloseBtn.value || showConfirmBtn.value);
</script>

<template>
  <Drawer
    v-model:visible="visible"
    :position="drawerModel.position || 'right'"
    :pt="pt"
    @after-hide="resetDrawer"
  >
    <template #header>
      <div class="flex flex-col gap-0.5">
        <span class="text-base font-medium">{{ drawerModel.header || '抽屉' }}</span>
        <span v-if="drawerModel.subHeader" class="text-xs text-gray-400 dark:text-gray-500">
          {{ drawerModel.subHeader }}
        </span>
      </div>
    </template>

    <div
      class="p-neural-action-drawer flex h-full items-center justify-center text-xs text-gray-400 dark:text-gray-500"
    >
      {{ currentData }}
    </div>

    <template v-if="hasFooter" #footer>
      <div class="flex justify-end gap-2">
        <Button
          v-if="showCloseBtn"
          :label="drawerModel.closeBtnText || '关闭'"
          severity="secondary"
          outlined
          size="small"
          @click="cancelDrawer"
        />
        <Button
          v-if="showConfirmBtn"
          :label="drawerModel.confirmBtnText || '确认'"
          size="small"
          @click="confirmDrawer"
        />
      </div>
    </template>
  </Drawer>
</template>
