<script setup lang="ts">
  import { NeuralToolbar } from '@neural/components';
  import type { ToolbarItem } from '@neural/components/toolbar';
  import { useOverlayAppendTo } from '@neural/composables/useOverlayAppendTo';
  import type { OpenModal } from '@neural/composables/userModal';
  import { useNeuralConfirm } from '@neural/core/confirmDialog.vue';
  import containerForm from '@neural/core/forms/container';
  import { getPlaceholderValue, isDataModelValid } from '@neural/core/utils';
  import { containerSubTypeNames } from '@neural/data/const';
  import { usePageNeuralStore } from '@neural/store';
  import { useContainerStore } from '@neural/store/container';
  import Popover from 'primevue/popover';
  import type { DefineComponent } from 'vue';
  import { computed, inject, useTemplateRef } from 'vue';

  import DataModelInfo from './dataModelInfo.vue';
  import NodeInfo, { type NodeInfoRow } from './nodeInfo.vue';

  const pageNeuralStore = usePageNeuralStore();
  const containerStore = useContainerStore();
  const { neuralConfirm } = useNeuralConfirm();

  // 由最外层 core/index.vue 注入，此处不再创建独立弹窗实例
  const openModal = inject<OpenModal | null>('neural-modal', null);

  const activeContainer = computed(() => pageNeuralStore.selectedContainer);

  // 独立窗口模式下把覆盖层渲染到新窗口内，未提供时保持默认 body
  const appendTo = useOverlayAppendTo();

  /** 容器信息弹层引用 */
  const infoPopover = useTemplateRef<DefineComponent<typeof Popover>>('infoPopover');

  /** 点击容器名称打开/关闭容器信息弹层 */
  function toggleInfo(event: MouseEvent) {
    infoPopover.value?.toggle(event);
  }

  /** 按字典取展示名称，未命中时回退原始值 */
  function dictLabel(dict: Record<string, string>, value?: string): string {
    return (value ? dict[value] : '') || value || '-';
  }

  // 容器基础信息：名称可编辑，子类型以标签展示
  const containerRows = computed<NodeInfoRow[]>(() => {
    const container = activeContainer.value;
    if (!container) return [];

    return [
      { label: '名称', value: container.name, editable: true, field: 'name' },
      { label: 'ID', value: container.id || '-' },
      // { label: '类型', value: dictLabel(nodeTypeNames, container.type) },
      {
        label: '子类型',
        value: dictLabel(containerSubTypeNames, container.subType),
        showTag: true,
      },
    ];
  });

  /** 保存可编辑行：按 field 写回容器字段 */
  function handleSaveRow(row: NodeInfoRow, value: string) {
    const container = activeContainer.value;
    if (container && row.field) (container as Record<string, any>)[row.field] = value;
  }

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
  <!-- 选中容器时显示：左侧为容器名称（点击查看容器信息），右侧为平铺操作按钮 -->
  <div v-if="pageNeuralStore.selectedContainerId" class="flex items-center gap-2">
    <span
      class="max-w-40 cursor-pointer truncate text-xs hover:text-(--p-primary-500)"
      @click="toggleInfo"
    >
      {{ activeContainer?.name || '容器' }}
    </span>
    <!-- 容器信息弹层：基础信息 + 数据模型详情 -->
    <Popover ref="infoPopover" :appendTo="appendTo">
      <div class="flex w-72 flex-col gap-2 text-xs">
        <div class="text-sm font-medium text-gray-800 dark:text-gray-100">容器信息</div>
        <NodeInfo :rows="containerRows" @save="handleSaveRow" />
        <div class="border-t border-gray-200 dark:border-gray-700"></div>
        <DataModelInfo :data-model="activeContainer?.props?.dataModel" />
      </div>
    </Popover>
    <NeuralToolbar :data="toolbarData" @click="handleClick" />
  </div>
</template>
