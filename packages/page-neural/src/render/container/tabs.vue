<!--
Tabs 容器（渲染层）
基于 PrimeVue Tabs 的基座，仅一个占位标签页
-->
<script setup lang="ts">
  import { useData } from '@neural/composables/useData';
  import type { Container } from '@neural/types';
  import type { TabsModelValue } from '@neural/types/tabs';
  import Badge from 'primevue/badge';
  import Tab from 'primevue/tab';
  import TabList from 'primevue/tablist';
  import TabPanel from 'primevue/tabpanel';
  import TabPanels from 'primevue/tabpanels';
  import Tabs from 'primevue/tabs';
  // import { NeuralIcon } from '@neural/components';
  import { computed, ref, watch } from 'vue';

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

  const nameField = computed(() => containerModel.value.nameField || 'label');
  const valueField = computed(() => containerModel.value.valueField);
  const numField = computed(() => containerModel.value.numField || 'num');

  const { data: sourceData } = useData(props.container, {});

  /** 标签页数据，统一为对象数组以便模板安全取值 */
  const data = computed<Record<string, any>[]>(() =>
    Array.isArray(sourceData.value) ? (sourceData.value as Record<string, any>[]) : []
  );

  // 监听数据变化，初始化默认选中项
  watch(
    data,
    (newData) => {
      if (newData.length) {
        activeTab.value = valueField.value ? newData[0][valueField.value] : 0;
      }
    },
    { immediate: true, deep: true }
  );
</script>

<template>
  <Tabs v-model:value="activeTab" class="tabs-container flex h-full w-full">
    <TabList>
      <Tab
        v-for="(tab, index) in data"
        :key="index"
        :value="valueField ? tab[valueField] : index"
        class="flex items-center gap-2"
      >
        <!-- <NeuralIcon name="Eye" /> -->
        {{ tab[nameField] }}
        <Badge v-if="tab[numField]" type="primary" size="small">{{ tab[numField] }}</Badge>
      </Tab>
    </TabList>
    <TabPanels class="flex-1 overflow-auto">
      <TabPanel
        v-for="(tab, index) in data"
        :key="index"
        :value="valueField ? tab[valueField] : index"
        class="h-full"
      >
        {{ activeTab }}
        {{ data }}
      </TabPanel>
    </TabPanels>
  </Tabs>
</template>
