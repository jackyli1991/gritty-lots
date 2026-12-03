<!--
Tabs 容器（渲染层）
基于 PrimeVue Tabs 的基座，仅一个占位标签页
-->
<script setup lang="ts">
  import type { Container } from '@neural/types';
  import Tab from 'primevue/tab';
  import TabList from 'primevue/tablist';
  import TabPanel from 'primevue/tabpanel';
  import TabPanels from 'primevue/tabpanels';
  import Tabs from 'primevue/tabs';

  defineOptions({
    name: 'PageTabsContainer',
  });

  interface ContainerProps {
    container: Container;
  }

  defineProps<ContainerProps>();

  // 基座占位标签页标识，后续按容器子节点生成
  const BASE_TAB_VALUE = 'tab-1';
</script>

<template>
  <Tabs :value="BASE_TAB_VALUE" class="page-tabs-container flex h-full w-full flex-col">
    <TabList>
      <Tab :value="BASE_TAB_VALUE">标签页 1</Tab>
    </TabList>
    <TabPanels class="flex-1 overflow-auto">
      <TabPanel :value="BASE_TAB_VALUE">
        <div
          class="flex h-full items-center justify-center text-xs text-gray-400 dark:text-gray-500"
        >
          Tabs 容器
        </div>
      </TabPanel>
    </TabPanels>
  </Tabs>
</template>
