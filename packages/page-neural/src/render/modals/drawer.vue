<script setup lang="ts">
  import {
    cancelDrawer,
    closeDrawer,
    confirmDrawer,
    drawerModel,
    drawerVisible,
    currentData,
    resetDrawer,
    drawerReferId,
  } from '@neural/render/actions/openDrawer';
  import ReferenceRender from '@neural/render/components/referenceRender/index.vue';
  import { getFieldsData } from '@neural/render/utils/common';
  import { registerTailwindClasses } from '@neural/render/utils/runtimeTailwind';
  import Button from 'primevue/button';
  import Drawer from 'primevue/drawer';
  import type { DrawerPassThroughOptions } from 'primevue/drawer';
  import { computed, watch } from 'vue';

  defineOptions({ name: 'RenderActionDrawer' });

  /** 抽屉显隐：关闭时只切换显隐，配置保留到关闭动画结束（after-hide）再清理 */
  const visible = computed({
    get: () => drawerVisible.value,
    set: (value: boolean) => {
      if (!value) closeDrawer();
    },
  });

  const header = computed(() => getFieldsData(currentData, drawerModel.value.header));
  const subHeader = computed(() => getFieldsData(currentData, drawerModel.value.subHeader));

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

  /** 设计态配置的动态 Tailwind 类名：运行时编译成样式后实时生效 */
  watch(
    () => drawerModel.value.class,
    (classNames) => registerTailwindClasses(classNames),
    { immediate: true }
  );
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
        <span v-if="header" class="text-base font-medium">{{ header }}</span>
        <span v-if="subHeader" class="text-xs text-gray-400 dark:text-gray-500">
          {{ subHeader }}
        </span>
      </div>
    </template>

    <div class="p-neural-action-drawer relative h-full">
      <ReferenceRender :reference-id="drawerReferId" />
    </div>

    <template v-if="hasFooter" #footer>
      <div class="flex justify-end gap-4">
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
          :severity="drawerModel.confirmSeverity || 'primary'"
          size="small"
          @click="confirmDrawer"
        />
      </div>
    </template>
  </Drawer>
</template>
