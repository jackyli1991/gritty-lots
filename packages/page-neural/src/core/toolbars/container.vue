<script setup lang="ts">
  import type { OpenModal } from '@neural/composables/userModal';
  import { useNeuralConfirm } from '@neural/core/confirmDialog.vue';
  import containerForm from '@neural/core/forms/container';
  import icons from '@neural/icons';
  import { usePageNeuralStore } from '@neural/store';
  import { getPlaceholderValue } from '@neural/utils';
  import { computed, inject, type Component } from 'vue';

  const pageNeuralStore = usePageNeuralStore();
  const { neuralConfirm } = useNeuralConfirm();

  // 由最外层 core/index.vue 注入，此处不再创建独立弹窗实例
  const openModal = inject<OpenModal | null>('neural-modal', null);

  /** 容器工具条按钮配置 */
  interface ContainerToolItem {
    label: string;
    icon?: Component;
    key: string;
    danger?: boolean;
    deleteConfig?: { enable: boolean; label: string; message: string };
  }

  // 工具栏配置：平铺按钮，删除按钮按 modalConfig 追加
  const toolbarData = computed<ContainerToolItem[]>(() => {
    const { formConfig, modalConfig } = containerForm;
    const tools: ContainerToolItem[] = formConfig.schema.map((item: any) => ({
      label: item.label,
      icon: icons[item.icon as keyof typeof icons] as Component | undefined,
      key: item.schemaName,
    }));
    // 删除按钮
    if (modalConfig.delete.enable) {
      tools.push({
        label: modalConfig.delete.label,
        icon: icons.Trash2,
        key: 'delete',
        danger: true,
        deleteConfig: modalConfig.delete,
      });
    }
    return tools;
  });

  const activeContainer = computed(() =>
    pageNeuralStore.getContainer(pageNeuralStore.activeContainerId)
  );

  function handleClick(key: string) {
    if (!activeContainer.value) return;
    if (key === 'delete') {
      // 获取删除配置
      const toolbarItem = toolbarData.value.find((it) => it.key === 'delete');
      const message = getPlaceholderValue(
        activeContainer || {},
        toolbarItem?.deleteConfig?.message || ''
      );
      neuralConfirm({
        // target: event.currentTarget as HTMLElement,
        message,
        type: 'delete',
        confirm: () => {
          // 执行删除回调
          pageNeuralStore.onDelete?.('container');
        },
      });
      return;
    }

    openModal?.({
      key: `container.${key}`, // 只打开指定配置
      props: activeContainer.value?.props || {},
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
</script>

<template>
  <!-- 选中容器时显示：左侧为容器名称，右侧为平铺操作按钮 -->
  <div
    v-if="pageNeuralStore.activeContainerId"
    class="flex items-center gap-2 border-l border-white/15 pl-2"
  >
    <span class="max-w-24 truncate text-xs text-white/60">
      {{ activeContainer?.name || '容器' }}
    </span>
    <div class="flex items-center gap-1">
      <button
        v-for="item in toolbarData"
        :key="item.key"
        type="button"
        :title="item.label"
        class="flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-150"
        :class="
          item.danger
            ? 'text-red-400 hover:bg-red-500/15 hover:text-red-300'
            : 'text-white/70 hover:bg-white/15 hover:text-white'
        "
        @click="handleClick(item.key)"
      >
        <component v-if="item.icon" :is="item.icon" :size="16" />
      </button>
    </div>
  </div>
</template>
