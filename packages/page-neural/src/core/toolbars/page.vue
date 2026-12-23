<script setup lang="ts">
  import { NeuralIcon, NeuralToolbar } from '@neural/components';
  import ListBoxPopover from '@neural/components/listBoxPopover';
  import type { ToolbarItem } from '@neural/components/toolbar';
  import { useOverlayAppendTo } from '@neural/composables/useOverlayAppendTo';
  import type { OpenModal } from '@neural/composables/userModal';
  import { useNeuralToast } from '@neural/composables/useToast';
  import { useNeuralConfirm } from '@neural/core/confirmDialog.vue';
  import { createPage } from '@neural/core/forms/page';
  import { nodeTypeNames } from '@neural/data/const';
  import { usePageNeuralStore } from '@neural/store';
  import { useLayoutStore } from '@neural/store/layout';
  import { usePageStore } from '@neural/store/page';
  import type { Page } from '@neural/types';
  import { storeToRefs } from 'pinia';
  import Button from 'primevue/button';
  import OverlayBadge from 'primevue/overlaybadge';
  import Popover from 'primevue/popover';
  import vTooltip from 'primevue/tooltip';
  import type { DefineComponent } from 'vue';
  import { computed, inject, useTemplateRef } from 'vue';

  import NodeInfo, { type NodeInfoRow } from './nodeInfo.vue';

  // 由最外层 core/index.vue 注入，此处不再创建独立弹窗实例
  const openModal = inject<OpenModal | null>('neural-modal', null);

  const { neuralToastSuccess } = useNeuralToast();
  const { neuralConfirm } = useNeuralConfirm();
  // 页面切换：下拉选择当前页面，加号按钮新增页面
  const pageStore = usePageStore();
  const layoutStore = useLayoutStore();
  const pageNeuralStore = usePageNeuralStore();
  const { pages, selectedPageId, selectedPage, dataSources } = storeToRefs(pageNeuralStore);
  const { layoutEditorVisible } = storeToRefs(layoutStore);

  const options = computed(() => pages.value.map((page) => ({ label: page.name, value: page.id })));

  // 独立窗口模式下把覆盖层渲染到新窗口内，未提供时保持默认 body
  const appendTo = useOverlayAppendTo();

  /** 页面信息弹层引用 */
  const infoPopover = useTemplateRef<DefineComponent<typeof Popover>>('infoPopover');

  /** 点击页面名称打开/关闭页面信息弹层 */
  function toggleInfo(event: MouseEvent) {
    infoPopover.value?.toggle(event);
  }

  /** 按字典取展示名称，未命中时回退原始值 */
  function dictLabel(dict: Record<string, string>, value?: string): string {
    return (value ? dict[value] : '') || value || '-';
  }

  // 页面基础信息：名称可编辑，类型以标签展示
  const pageRows = computed<NodeInfoRow[]>(() => {
    const page = selectedPage.value;
    if (!page) return [];

    return [
      { label: '名称', value: page.name, editable: true, field: 'name' },
      { label: 'ID', value: page.id || '-' },
      { label: '描述', value: page.description || '-' },
      { label: '类型', value: dictLabel(nodeTypeNames, page.type), showTag: true },
    ];
  });

  /** 保存可编辑行：按 field 写回页面字段 */
  function handleSaveRow(row: NodeInfoRow, value: string) {
    const page = selectedPage.value;
    if (page && row.field) (page as Record<string, any>)[row.field] = value;
  }

  /** 切换页面：同步选中页面，并清空编辑模式下已选中的容器 */
  function handlePageChange(id: string | number | undefined) {
    pageNeuralStore.setSelectedPageId(String(id ?? ''));
    pageNeuralStore.setSelectedContainerId('');
  }

  // 工具栏配置：平铺按钮，按 visible 控制显隐
  const toolbarData = computed<ToolbarItem[][]>(() => [
    [
      {
        label: '编辑页面',
        icon: 'SquarePen',
        key: 'editPage',
        hidden: layoutEditorVisible.value,
        command: handleEditPage,
      },
      {
        label: '删除页面',
        icon: 'Trash2',
        color: 'red',
        hidden: (selectedPage.value && selectedPage.value?.isRoot) || layoutEditorVisible.value,
        key: 'deletePage',
        command: handleDeletePage,
      },
      {
        label: '锁定页面',
        icon: 'Lock',
        key: 'lockPage',
        hidden: layoutEditorVisible.value,
        command: handleLockPage,
      },
      {
        label: '编辑布局',
        icon: 'LayoutDashboard',
        hidden: !selectedPage.value?.layoutLock || layoutEditorVisible.value,
        key: 'unlockLayout',
        command: handleUnlockLayout,
      },
      // {
      //   label: '数据源',
      //   icon: 'Database',
      //   key: 'addDataSource',
      //   dot: dataSources.value.length, // 数据源数量
      //   hidden: layoutEditorVisible.value,
      //   command: handleAddDataSource,
      // },
    ],
  ]);

  // 新增页面
  function handleAddPage() {
    const newPage = createPage({});
    openModal?.({
      key: 'page',
      props: newPage.props,
      nodeData: newPage,
      formConfig: {
        submitText: '新增',
        onSubmit: async (data, key) => {
          console.log('提交数据', key, data);
          const { name, description, ...props } = data;
          newPage.name = name;
          newPage.description = description ?? '';
          newPage.props = { ...newPage.props, ...props };
          // 新增页面逻辑
          pageStore.addPage(newPage);
        },
      },
    });
  }

  // 编辑页面
  function handleEditPage() {
    if (!selectedPage.value) {
      return;
    }
    const editProps = {
      name: selectedPage.value.name,
      description: selectedPage.value.description,
      ...selectedPage.value.props,
    };
    openModal?.({
      key: 'page',
      props: editProps,
      nodeData: selectedPage.value,
      formConfig: {
        submitText: '保存',
        onSubmit: async (data) => {
          // 更新页面
          pageStore.updatePage(data as Page);
        },
      },
    });
  }

  // 删除页面
  function handleDeletePage() {
    if (!selectedPage.value) {
      return;
    }
    neuralConfirm({
      message: '删除后页面关联的所有组件也将被删除，是否继续？',
      header: '删除页面',
      type: 'delete',
      confirm: () => {
        neuralToastSuccess('to do');
      },
      reject: () => {},
    });
  }

  // 锁定页面
  function handleLockPage() {
    neuralToastSuccess('to do');
  }

  // 锁定布局
  function handleLockLayout() {
    pageStore.setLayoutLock(true);
    neuralToastSuccess('已锁定');
    layoutStore.ensureLayoutContainers();
    layoutStore.setLayoutEditorVisible(false);
    layoutStore.clearSelectedNode();
    layoutStore.setHoveredPanelId(null);
  }

  // 解锁布局
  function handleUnlockLayout() {
    neuralConfirm({
      message: '是否重新编辑页面布局？',
      header: '页面布局',
      type: 'alert',
      confirm: () => {
        pageStore.setLayoutLock(false);
        // 解锁后全屏展示页面布局编辑器
        layoutStore.setLayoutEditorVisible(true);
        layoutStore.setLayersVisible(true);
        neuralToastSuccess('已解锁', '可以重新编辑布局');
      },
      reject: () => {},
    });
  }

  // 新增数据源
  function handleAddDataSource() {
    if (!selectedPage.value) {
      return;
    }
    openModal?.({
      key: 'database',
      props: {},
      nodeData: {},
    });
  }

  // 点击工具按钮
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
  <div class="flex items-center gap-2">
    <NeuralIcon
      v-tooltip.top="{ value: '新增页面' }"
      class="rounded-full text-white bg-(--p-primary-500) p-1"
      name="Plus"
      @click.stop="handleAddPage"
    />
    <OverlayBadge
      severity="danger"
      size="small"
      :value="dataSources.length"
      :pt="{
        root: {
          style: {
            '--p-overlaybadge-outline-width': '1px',
            '--p-badge-sm-min-width': '12px',
            '--p-badge-sm-height': '12px',
          },
        },
      }"
    >
      <NeuralIcon
        v-tooltip.top="{ value: '数据源' }"
        class="rounded-full text-white bg-(--p-primary-500) p-1.5"
        name="Database"
        :size="12"
        @click.stop="handleAddDataSource"
      />
    </OverlayBadge>
    <!-- 页面切换：单独图标打开页面列表 -->
    <ListBoxPopover
      :model-value="selectedPageId"
      :options="options"
      @update:model-value="handlePageChange"
    >
      <NeuralIcon
        v-tooltip.top="{ value: '切换页面' }"
        class="rounded-full text-white bg-(--p-primary-500) p-1"
        name="ChevronsUpDown"
      />
    </ListBoxPopover>
    <span class="mx-1 h-4 w-px bg-black/15" />
    <!-- 页面名称：点击查看页面信息 -->
    <span
      class="max-w-40 cursor-pointer truncate text-xs hover:text-(--p-primary-500)"
      @click="toggleInfo"
    >
      {{ selectedPage?.name || '页面' }}
    </span>
    <!-- 页面信息弹层：基础信息 + 类型标签 -->
    <Popover ref="infoPopover" :appendTo="appendTo">
      <div class="flex w-72 flex-col gap-2 text-xs">
        <div class="text-sm font-medium text-gray-800 dark:text-gray-100">页面信息</div>
        <NodeInfo :rows="pageRows" @save="handleSaveRow" />
        <div class="border-t border-gray-200 dark:border-gray-700"></div>
        <div class="flex gap-2">
          <span class="w-16 shrink-0 text-gray-400 dark:text-gray-500">数据源</span>
          <span class="break-all text-gray-700 dark:text-gray-200"
            >已配置{{ selectedPage?.props.dataSourceList.length }}个</span
          >
        </div>
      </div>
    </Popover>
    <!-- 工具按钮 -->
    <NeuralToolbar :data="toolbarData" @click="handleClick" />

    <Button
      v-if="!selectedPage?.layoutLock"
      size="small"
      variant="text"
      class="h-7 px-2 text-xs text-nowrap"
      @click="handleLockLayout"
    >
      <NeuralIcon :size="14" name="Check" />
      锁定布局
    </Button>
  </div>
</template>
