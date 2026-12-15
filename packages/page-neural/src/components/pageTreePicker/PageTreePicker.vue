<script setup lang="ts">
  import { nodeTypes, nodeTypeNames } from '@neural/data/const';
  import { nestedFormControl } from '@neural/data/form';
  import { usePageNeuralStore } from '@neural/store';
  import { resolveDataModelMode } from '@neural/store/dataSource';
  import type { Container, DataModelOptions, LayoutSplitterNode } from '@neural/types';
  import { storeToRefs } from 'pinia';
  import Tag from 'primevue/tag';
  import type { TreeNode } from 'primevue/treenode';
  import TreeSelect from 'primevue/treeselect';
  import { computed, ref, useAttrs, watch } from 'vue';

  import { useOverlayAppendTo } from '../../composables/useOverlayAppendTo';

  defineOptions({ name: 'PageTreePicker', inheritAttrs: false });

  /** 选择模式：dataModel 返回引用实体 id；page 仅可选其他页面，返回页面 id；container 仅可选容器，返回容器 id */
  type SelectMode = 'dataModel' | 'page' | 'container';

  interface Props {
    modelValue?: string | null;
    selectMode?: SelectMode;
    name?: string;
    invalid?: boolean;
    disabled?: boolean;
    size?: 'small' | 'large';
  }

  const props = withDefaults(defineProps<Props>(), {
    modelValue: null,
    selectMode: 'dataModel',
    size: 'small',
  });

  const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

  // 独立窗口模式下把覆盖层渲染到新窗口内
  const appendTo = useOverlayAppendTo();

  const pageNeuralStore = usePageNeuralStore();

  const { selectedPageId, selectedContainerId } = storeToRefs(pageNeuralStore);

  /** 层级实体：页面 / 容器 / 节点均可能挂载 props.dataModel */
  interface HierarchyEntity {
    id?: string;
    name?: string;
    title?: string;
    parentId?: string;
    containerId?: string;
    props?: Record<string, unknown>;
    children?: string[];
  }

  /** 可选中节点的业务值 */
  interface NodeData {
    referenceId: string;
    sourceId: string;
  }

  type NodeType = keyof typeof nodeTypes;

  /** key → 节点数据，用于把 TreeSelect 的选中 key 还原为业务值 */
  const nodeDataMap = new Map<string, NodeData>();

  /** 读取实体上的 dataModel 配置 */
  function getDataModel(entity: { props?: Record<string, unknown> }): DataModelOptions | undefined {
    return entity.props?.dataModel as DataModelOptions | undefined;
  }

  /**
   * 实体作为引用来源时的数据源 id
   * 返回 null 表示不可选择；返回空字符串表示数据可自给（自定义 / 引用链），无需数据源
   */
  function getSelectableSourceId(entity: { props?: Record<string, unknown> }): string | null {
    const dataModel = getDataModel(entity);
    const entityMode = resolveDataModelMode(dataModel);
    if (!dataModel || !entityMode) return null;
    if (entityMode === 'source') return dataModel.sourceId || null;
    if (entityMode === 'custom') return dataModel.customJson?.trim() ? '' : null;
    return dataModel.referenceId ? dataModel.sourceId || '' : null;
  }

  /** 判断实体在当前选择模式下是否可选中 */
  function isSelectable(kind: NodeType, entity: HierarchyEntity, sourceId: string | null): boolean {
    if (!entity.id) return false;
    if (props.selectMode === 'page') {
      return kind === (nodeTypes.page as NodeType) && entity.id !== selectedPageId.value;
    }
    if (props.selectMode === 'container') {
      return kind === (nodeTypes.container as NodeType) && entity.id !== selectedContainerId.value;
    }
    return sourceId !== null;
  }

  /** 生成层级节点：不可选中的实体仍然展示，但置灰不可选择 */
  function createEntityNode(
    entity: HierarchyEntity,
    keyPrefix: NodeType,
    fallbackLabel: string,
    children: TreeNode[] = []
  ): TreeNode {
    const key = `${keyPrefix}:${entity.id}`;
    const sourceId = getSelectableSourceId(entity);
    const selectable = isSelectable(keyPrefix, entity, sourceId);

    if (selectable && entity.id) {
      nodeDataMap.set(key, { referenceId: entity.id, sourceId: sourceId ?? '' });
    }

    return {
      key,
      id: entity.id,
      type: keyPrefix,
      label: entity.name || entity.title || fallbackLabel,
      selectable,
      children,
    };
  }

  /** store 中的 nodes 暂无强类型，按 parentId / containerId 归属到容器 */
  function getContainerNodes(containerId: string): HierarchyEntity[] {
    return (pageNeuralStore.nodes as unknown as HierarchyEntity[]).filter(
      (node) => !!node.id && (node.parentId === containerId || node.containerId === containerId)
    );
  }

  /** 按 id 查找节点，用于递归挂载子节点 */
  function getNodeById(id: string): HierarchyEntity | undefined {
    return (pageNeuralStore.nodes as unknown as HierarchyEntity[]).find((node) => node.id === id);
  }

  /** 构建节点及其子节点，ancestors 用于避免循环引用 */
  function buildNode(node: HierarchyEntity, ancestors: Set<string>): TreeNode {
    const children: TreeNode[] = [];

    if (node.id && !ancestors.has(node.id)) {
      const nextAncestors = new Set(ancestors).add(node.id);
      for (const childId of node.children ?? []) {
        const child = getNodeById(childId);
        if (child) children.push(buildNode(child, nextAncestors));
      }
    }

    return createEntityNode(node, nodeTypes.node as NodeType, '未命名节点', children);
  }

  /** 构建容器及其子容器、归属节点；返回 null 表示该容器被排除（容器模式下排除当前容器） */
  function buildContainer(container: Container, ancestors: Set<string>): TreeNode | null {
    if (props.selectMode === 'container' && container.id === selectedContainerId.value) return null;

    const children: TreeNode[] = [];

    if (!ancestors.has(container.id)) {
      const nextAncestors = new Set(ancestors).add(container.id);
      const addedNodeIds = new Set<string>();

      for (const childId of container.children ?? []) {
        if (nextAncestors.has(childId)) continue;

        const childContainer = pageNeuralStore.getContainer(childId);
        if (childContainer) {
          const childTree = buildContainer(childContainer, nextAncestors);
          if (childTree) children.push(childTree);
          continue;
        }

        // children 也可能直接引用节点
        const childNode = getNodeById(childId);
        if (childNode) {
          children.push(buildNode(childNode, nextAncestors));
          if (childNode.id) addedNodeIds.add(childNode.id);
        }
      }

      // 兼容通过 parentId / containerId 归属的节点
      for (const node of getContainerNodes(container.id)) {
        if (!node.id || addedNodeIds.has(node.id)) continue;
        children.push(buildNode(node, nextAncestors));
      }
    }

    return createEntityNode(container, nodeTypes.container as NodeType, '未命名容器', children);
  }

  /** 递归收集布局面板上挂载的所有容器 id */
  function collectContainerIds(splitter: LayoutSplitterNode): string[] {
    const ids: string[] = [];
    for (const panel of splitter.children) {
      if (panel.children.length) {
        for (const child of panel.children) {
          ids.push(...collectContainerIds(child));
        }
      } else if (panel.containerId) {
        ids.push(panel.containerId);
      }
    }
    return ids;
  }

  /** 页面 → 容器 → 节点（跳过布局层）；page 模式仅保留其他页面 */
  const treeOptions = computed<TreeNode[]>(() => {
    nodeDataMap.clear();
    const options: TreeNode[] = [];

    for (const page of pageNeuralStore.pages) {
      // 页面模式：只展示除当前页以外的页面，不挂载子层级
      if (props.selectMode === 'page') {
        if (page.id === selectedPageId.value) continue;
        options.push(createEntityNode(page, nodeTypes.page as NodeType, '未命名页面'));
        continue;
      }

      const layout = pageNeuralStore.layouts.find((item) => item.id === page.layoutId);
      const childContainers: TreeNode[] = [];

      if (layout) {
        const ancestors = new Set<string>();
        const added = new Set<string>();
        for (const containerId of collectContainerIds(layout)) {
          if (added.has(containerId)) continue;
          const container = pageNeuralStore.getContainer(containerId);
          if (!container) continue;
          const containerTree = buildContainer(container, ancestors);
          if (containerTree) childContainers.push(containerTree);
          added.add(containerId);
        }
      }

      options.push(
        createEntityNode(page, nodeTypes.page as NodeType, '未命名页面', childContainers)
      );
    }

    return options;
  });

  /** TreeSelect 的选中 key 映射（单选模式仅一个 key） */
  const selectedKeys = ref<Record<string, boolean>>({});

  /** 根据外部选中的引用实体 id 定位对应的树节点 key */
  function findKeyByValue(referenceId?: string | null): string | undefined {
    if (!referenceId) return undefined;
    for (const [key, item] of nodeDataMap) {
      if (item.referenceId === referenceId) return key;
    }
    return undefined;
  }

  /** 同步外部值到 TreeSelect 选中状态，数据树变化后重新映射 */
  watch(
    [treeOptions, () => props.modelValue],
    () => {
      const key = findKeyByValue(props.modelValue);
      selectedKeys.value = key ? { [key]: true } : {};
    },
    { immediate: true }
  );

  /** 将选中的 key 还原为引用实体 id */
  function onSelectionChange(keys: Record<string, boolean> | null) {
    const selectedKey = keys ? Object.keys(keys).find((key) => keys[key]) : undefined;
    const data = selectedKey ? nodeDataMap.get(selectedKey) : undefined;
    emit('update:modelValue', data?.referenceId ?? '');
  }

  const attrs = useAttrs();

  /** TreeSelect 固定配置与外部 attrs 合并，外部传入的属性优先 */
  const treeSelectProps = computed(() => ({
    // 固定配置
    selectionMode: 'single',
    filter: true,
    filterPlaceholder: '搜索页面 / 容器 / 节点',
    placeholder: '使用已有页面/容器/组件的数据',
    emptyMessage: '暂无可引用的数据',
    showClear: true,
    fluid: true,
    scrollHeight: '30rem',
    formControl: nestedFormControl,
    // 状态与数据
    modelValue: selectedKeys.value,
    appendTo: appendTo.value,
    options: treeOptions.value,
    name: props.name,
    invalid: props.invalid,
    disabled: props.disabled,
    size: props.size,
    // 外部属性覆盖默认值
    ...attrs,
  }));
</script>

<template>
  <TreeSelect v-bind="treeSelectProps" @update:model-value="onSelectionChange">
    <template #option="{ node }">
      <div class="flex items-center gap-2">
        <span :class="node.selectable === false ? 'text-gray-400 dark:text-gray-500' : ''">
          {{ node.label }}
        </span>
        <Tag severity="secondary">{{
          nodeTypeNames[node.type as keyof typeof nodeTypeNames] ?? node.type
        }}</Tag>
        <Tag v-if="selectedPageId === node.id" severity="warn">当前页</Tag>
        <Tag v-if="selectedContainerId === node.id" severity="info">当前容器</Tag>
      </div>
    </template>
  </TreeSelect>
</template>
