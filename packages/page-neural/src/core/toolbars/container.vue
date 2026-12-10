<script setup lang="ts">
  import { NeuralToolbar } from '@neural/components';
  import type { ToolbarItem } from '@neural/components/toolbar';
  import type { OpenModal } from '@neural/composables/userModal';
  import { useNeuralConfirm } from '@neural/core/confirmDialog.vue';
  import containerForm from '@neural/core/forms/container';
  import { getPlaceholderValue, isDataModelValid } from '@neural/core/utils';
  import { usePageNeuralStore } from '@neural/store';
  import { useContainerStore } from '@neural/store/container';
  import vTooltip from 'primevue/tooltip';
  import { computed, inject } from 'vue';

  const pageNeuralStore = usePageNeuralStore();
  const containerStore = useContainerStore();
  const { neuralConfirm } = useNeuralConfirm();

  // 由最外层 core/index.vue 注入，此处不再创建独立弹窗实例
  const openModal = inject<OpenModal | null>('neural-modal', null);

  const activeContainer = computed(() => pageNeuralStore.selectedContainer);

  // 删除容器
  function handleDelete() {
    if (!activeContainer.value) return;
    const message = getPlaceholderValue(
      activeContainer.value,
      containerForm.modalConfig.delete.message
    );
    neuralConfirm({
      message,
      type: 'delete',
      confirm: () => {
        // 执行删除回调
        containerStore.deleteContainer();
      },
    });
  }

  // 打开容器属性配置弹窗
  function handleOpenField(key: string) {
    if (!activeContainer.value) return;
    openModal?.({
      key: `container.${key}`, // 只打开指定配置
      props: activeContainer.value.props || {},
      nodeData: activeContainer.value as Record<string, any>,
      modalConfig: {
        component: 'dialog', // 对话框方式
        delete: {
          enable: false, // 不显示删除按钮
        },
        collapse: {
          enable: false, // 不显示手风琴按钮
        },
      },
    });
  }

  // 工具栏配置：平铺按钮，删除按钮按 modalConfig 追加
  const toolbarData = computed<ToolbarItem[][]>(() => {
    const { formConfig, modalConfig } = containerForm;
    const group: ToolbarItem[] = formConfig.schema.map((item: any) => ({
      label: item.label,
      icon: item.icon,
      key: item.schemaName,
      command: () => handleOpenField(item.schemaName),
    }));

    // 配置了数据源时，显示小红点提示
    const dataModel = activeContainer.value?.props?.dataModel || {};
    if (isDataModelValid(dataModel)) {
      group.forEach((item: ToolbarItem) => item.key === 'dataModel' && (item.dot = true));
    }

    // 删除按钮
    if (modalConfig.delete.enable) {
      group.push({
        label: modalConfig.delete.label,
        icon: 'Trash2',
        key: 'delete',
        danger: true,
        command: handleDelete,
      });
    }
    return [group];
  });

  // 点击工具按钮：按 key 分发到对应 command（与 page.vue 保持一致）
  function handleClick(val: string | undefined) {
    if (val) {
      toolbarData.value.forEach((g) => {
        g.forEach((it) => {
          if (it.key === val) {
            it.command?.();
          }
        });
      });
    }
  }
</script>

<template>
  <!-- 选中容器时显示：左侧为容器名称，右侧为平铺操作按钮 -->
  <div v-if="pageNeuralStore.selectedContainerId" class="flex items-center gap-2">
    <span class="truncate text-xs" v-tooltip.top="{ value: activeContainer?.id, autoHide: false }">
      {{ activeContainer?.name || '容器' }}
    </span>
    <NeuralToolbar :data="toolbarData" @click="handleClick" />
  </div>
</template>
