<!--
Tabs 容器（渲染层）
基于 PrimeVue Tabs 的基座，仅一个占位标签页
-->
<script setup lang="ts">
  import NeuralIcon from '@neural/components/icon';
  import { useData } from '@neural/composables/useData';
  import { nodeTypes } from '@neural/data/const';
  import StatusPlaceholder from '@neural/render/components/statusPlaceholder/index.vue';
  import ContainerRender from '@neural/render/container/index.vue';
  import PageRender from '@neural/render/page/index.vue';
  import { getNodeTypeById } from '@neural/render/utils/common';
  import { resolveField, getObjectValueByPath } from '@neural/shared/utils';
  import type { Container } from '@neural/types';
  import type { TabMap, TabsModelValue } from '@neural/types/tabs';
  import Badge from 'primevue/badge';
  import Tab from 'primevue/tab';
  import TabList from 'primevue/tablist';
  import TabPanel from 'primevue/tabpanel';
  import TabPanels from 'primevue/tabpanels';
  import Tabs from 'primevue/tabs';
  import { computed, ref, watch, h } from 'vue';

  defineOptions({
    name: 'TabsContainer',
  });

  interface ContainerProps {
    container: Container;
  }

  const props = defineProps<ContainerProps>();

  const activeTab = ref<string | number>('');

  /** 容器级配置 */
  const containerModel = computed<TabsModelValue>(
    () => (props.container?.props.containerModel as TabsModelValue) || ({} as TabsModelValue)
  );

  const nameField = computed(() => resolveField(containerModel.value.nameField) || '');
  const valueField = computed(() => resolveField(containerModel.value.valueField));
  const numField = computed(() => resolveField(containerModel.value.numField) || '');

  const { data: sourceData } = useData(props.container, {});

  /** 标签页数据，统一为对象数组以便模板安全取值 */
  const data = computed<Record<string, any>[]>(() =>
    Array.isArray(sourceData.value) ? (sourceData.value as Record<string, any>[]) : []
  );

  /** tabKey → TabMap 快速查找：tabKey 与 Tab :value 取值保持一致 */
  const tabMapLookup = computed<Record<string, TabMap>>(() => {
    const maps = containerModel.value.tabMaps ?? [];
    const lookup: Record<string, TabMap> = {};
    for (const item of maps) {
      if (item?.tabKey != null && item.tabKey !== '') {
        lookup[item.tabKey] = item;
      }
    }
    return lookup;
  });

  /** 根据 tab 的 :value 查找对应的 TabMap，未命中返回 undefined */
  function getTabMap(tabValue: string | number): TabMap | undefined {
    // 先尝试原值；再尝试转为字符串（因为 Select optionValue 可能是数字/字符串混杂）
    return tabMapLookup.value[tabValue] ?? tabMapLookup.value[String(tabValue)];
  }

  /** 统一的 tab 渲染模型：把 valueField / nameField / tabMaps 映射到扁平属性，模板直接消费 */
  interface RenderTab {
    value: string | number;
    label: string;
    icon?: string;
    num?: unknown;
    badgeType?: string;
    referenceId?: string;
    raw: Record<string, any>;
  }

  const renderTabs = computed<RenderTab[]>(() =>
    data.value.map((tab, index) => {
      // 字段可能是 'object.key.arr' 形式，按路径取嵌套值
      const value = valueField.value ? getObjectValueByPath(tab, valueField.value) : index;
      const map = getTabMap(value);
      return {
        value,
        label: (nameField.value ? getObjectValueByPath(tab, nameField.value) : undefined) ?? '',
        icon: map?.icon,
        num: numField.value ? getObjectValueByPath(tab, numField.value) : undefined,
        badgeType: map?.badgeType,
        referenceId: map?.referenceId,
        raw: tab,
      };
    })
  );

  // 当前tab引用的内容id
  const activeReferenceId = computed(
    () => renderTabs.value.find((t) => t.value === activeTab.value)?.referenceId || ''
  );

  // tab内容渲染
  const renderTabContent = computed(() => {
    if (!activeReferenceId.value) {
      return h(StatusPlaceholder, {
        class: 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
        status: 'configuration',
        text: 'tab内容为空',
      });
    }
    const nodeType = getNodeTypeById(activeReferenceId.value);
    if (nodeType === nodeTypes.container) {
      return h(ContainerRender, { id: activeReferenceId.value });
    } else if (nodeType === nodeTypes.page) {
      return h(PageRender, { id: activeReferenceId.value });
    } else {
      return h(StatusPlaceholder, {
        class: 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
        status: 'configuration',
        text: `未识别的tab内容类型：${activeReferenceId.value}`,
      });
    }
  });

  // 监听数据变化，初始化默认选中项
  watch(
    renderTabs,
    (tabs) => {
      if (tabs.length && !tabs.some((t) => t.value === activeTab.value)) {
        activeTab.value = tabs[0].value;
      }
    },
    { immediate: true, deep: true }
  );
</script>

<template>
  <Tabs
    v-model:value="activeTab"
    class="p-neural-container-tabs flex h-full w-full"
    scrollable
    lazy
  >
    <TabList>
      <Tab
        v-for="(tab, index) in renderTabs"
        :key="index"
        :value="tab.value"
        class="flex items-center gap-2"
      >
        <NeuralIcon v-if="tab.icon" :name="tab.icon" :size="14" />
        {{ tab.label }}
        <Badge v-if="tab.num" :severity="(tab.badgeType as any) || 'primary'" size="small">{{
          tab.num
        }}</Badge>
      </Tab>
    </TabList>
    <TabPanels class="flex-1 overflow-auto">
      <TabPanel v-for="(tab, index) in renderTabs" :key="index" :value="tab.value" class="h-full">
        <component :is="renderTabContent" />
      </TabPanel>
    </TabPanels>
  </Tabs>
</template>
