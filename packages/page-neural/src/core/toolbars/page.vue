<script setup lang="ts">
  import { Database, LayoutDashboard, Lock, Plus, SquarePen, Trash2 } from '@lucide/vue';
  import { NeuralIcon } from '@neural/components';
  import type { OpenModal } from '@neural/composables/userModal';
  import { useNeuralToast } from '@neural/composables/useToast';
  import { useNeuralConfirm } from '@neural/core/confirmDialog.vue';
  import { createPage } from '@neural/core/forms/page';
  import { usePageNeuralStore } from '@neural/store';
  import { resolveDataModelMode } from '@neural/store/dataSource';
  import { useLayoutStore } from '@neural/store/layout';
  import type { DataModelOptions } from '@neural/types';
  import type { Page } from '@neural/types';
  import { merge } from 'lodash-es';
  import { storeToRefs } from 'pinia';
  import Button from 'primevue/button';
  import Select from 'primevue/select';
  import { computed, h, inject, type Component } from 'vue';

  // 由最外层 core/index.vue 注入，此处不再创建独立弹窗实例
  const openModal = inject<OpenModal | null>('neural-modal', null);

  const { neuralToastSuccess } = useNeuralToast();
  const { neuralConfirm } = useNeuralConfirm();
  // 页面切换：下拉选择当前页面，加号按钮新增页面
  const pageNeuralStore = usePageNeuralStore();
  const layoutStore = useLayoutStore();
  const { pages, activePageId, activePage } = storeToRefs(pageNeuralStore);

  const options = computed(() => pages.value.map((page) => ({ label: page.name, value: page.id })));

  /** 工具条按钮配置 */
  interface PageToolItem {
    label: string;
    icon: Component;
    command: () => void;
    visible?: boolean;
    danger?: boolean;
  }

  // 工具栏配置：平铺按钮，按 visible 控制显隐
  const toolbarData = computed<PageToolItem[]>(() => [
    {
      label: '新增页面',
      icon: Plus,
      command: handleAddPage,
    },
    {
      label: '编辑页面',
      icon: SquarePen,
      command: handleEditPage,
    },
    {
      label: '删除页面',
      icon: Trash2,
      danger: true,
      visible: !activePage.value || activePage.value?.deletable,
      command: handleDeletePage,
    },
    {
      label: '锁定页面',
      icon: Lock,
      command: handleLockPage,
    },
    {
      label: '编辑布局',
      icon: LayoutDashboard,
      visible: activePage.value?.layoutLock,
      command: handleUnlockLayout,
    },
    {
      label: '数据源',
      icon: Database,
      command: handleAddDataSource,
    },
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
          newPage.description = description;
          newPage.props = { ...newPage.props, ...props };
          // 新增页面逻辑
          pageNeuralStore.addPage(newPage);
        },
      },
    });
  }

  // 编辑页面
  function handleEditPage() {
    if (!activePage.value) {
      return;
    }
    const editProps = {
      name: activePage.value.name,
      description: activePage.value.description,
      ...activePage.value.props,
    };
    openModal?.({
      key: 'page',
      props: editProps,
      nodeData: activePage.value,
      formConfig: {
        submitText: '保存',
        onSubmit: async (data, key) => {
          console.log('提交数据', key, data);
          const { name, description, ...props } = data;
          // 以新对象为 merge 目标，避免 lodash merge 原地修改页面已有的嵌套对象引用
          const editPage = merge({}, activePage.value, { name, description, props });
          // 编辑页面逻辑
          pageNeuralStore.updatePage(editPage as Page);
        },
      },
    });
  }

  // 删除页面
  function handleDeletePage() {
    if (!activePage.value) {
      return;
    }
    neuralConfirm({
      message: '删除后页面关联的所有组件也将被删除，是否继续？',
      header: '删除页面',
      type: 'delete',
      confirm: () => {
        // pageNeuralStore.deletePage(activePage.value.id);
        neuralToastSuccess('to do');
      },
      reject: () => {},
    });
  }

  // 锁定页面
  function handleLockPage() {
    // pageNeuralStore.setPageLock(true);
    neuralToastSuccess('to do');
  }

  // 锁定布局
  function handleLockLayout() {
    pageNeuralStore.setLayoutLock(true);
    neuralToastSuccess('已锁定');
    pageNeuralStore.ensureLayoutContainers();
    pageNeuralStore.setLayoutEditorVisible(false);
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
        pageNeuralStore.setLayoutLock(false);
        // 解锁后全屏展示页面布局编辑器
        pageNeuralStore.setLayoutEditorVisible(true);
        layoutStore.setLayersVisible(true);
        neuralToastSuccess('已解锁', '可以重新编辑布局');
      },
      reject: () => {},
    });
  }

  // 新增数据源
  function handleAddDataSource() {
    if (!activePage.value) {
      return;
    }
    openModal?.({
      key: 'database',
      props: {},
      nodeData: {},
    });
  }

  /** 数据模型是否已配置实际数据来源（默认 source 模式但未选数据源时不算） */
  function hasDataModel(dataModel?: DataModelOptions | null): boolean {
    const mode = resolveDataModelMode(dataModel);
    if (!dataModel || !mode) return false;
    if (mode === 'source') return !!dataModel.sourceId;
    if (mode === 'custom') return !!dataModel.customJson?.trim();
    return !!dataModel.referenceId;
  }

  // select 自定义选项
  function getOption(id: string) {
    let page = pageNeuralStore.getPage(id);
    const info: { layoutLock?: boolean; useHttp?: boolean } = {};
    if (!page) {
      return null;
    }
    info.layoutLock = page.layoutLock;
    info.useHttp = hasDataModel(page.props?.dataModel);
    return h('div', { class: 'flex items-center gap-1' }, [
      h('span', {}, page.name),
      info.layoutLock && h(NeuralIcon, { name: 'Layout', size: 12 }),
      info.useHttp && h(NeuralIcon, { name: 'Database', size: 12 }),
    ]);
  }
</script>

<template>
  <div class="flex items-center gap-2">
    <Select
      v-model="activePageId"
      class="w-40 text-xs"
      size="small"
      :pt="{ root: { class: 'h-7 bg-gray-950/95! border-white/20!' } }"
      :options="options"
      option-label="label"
      option-value="value"
    >
      <template #value="slotProps">
        <component :is="getOption(slotProps.value)" class="text-white" />
      </template>
      <template #option="slotProps">
        <component :is="getOption(slotProps.option.value)" />
      </template>
    </Select>

    <!-- 工具按钮：平铺展示，按 visible 控制显隐 -->
    <div class="flex items-center gap-1">
      <button
        v-for="item in toolbarData"
        v-show="item.visible !== false"
        :key="item.label"
        type="button"
        :title="item.label"
        class="flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-150"
        :class="
          item.danger
            ? 'text-red-400 hover:bg-red-500/15 hover:text-red-300'
            : 'text-white/70 hover:bg-white/15 hover:text-white'
        "
        @click="item.command()"
      >
        <component :is="item.icon" :size="16" />
      </button>
    </div>

    <Button
      v-if="!activePage?.layoutLock"
      size="small"
      variant="text"
      class="h-7 px-2 text-xs"
      @click="handleLockLayout"
    >
      <NeuralIcon :size="14" name="Check" />
      锁定布局
    </Button>
  </div>
</template>
