import { usePageNeuralStore } from '@neural/store';
import { defineStore } from 'pinia';

// 容器域：容器列表、当前激活容器，以及容器的增删查改
export const useContainerStore = defineStore('page-neural-container', {
  state: () => ({}),
  actions: {
    // 删除容器
    deleteContainer() {
      const pageNeuralStore = usePageNeuralStore();
      const deleteContainer = pageNeuralStore.selectedContainer;
      console.log('删除容器', deleteContainer);
      if (!deleteContainer) {
        return false;
      }
      // 从父容器的 children 中删除
      if (deleteContainer.parentId) {
        const parent = pageNeuralStore.getContainer(deleteContainer.parentId);
        if (parent) {
          parent.children = parent.children.filter((child) => child !== deleteContainer.id);
        }
      }
      usePageNeuralStore().containers = usePageNeuralStore().containers.filter(
        (item) => item.id !== deleteContainer.id
      );
      pageNeuralStore.setSelectedContainerId('');
    },
  },
});

export type ContainerStore = ReturnType<typeof useContainerStore>;
