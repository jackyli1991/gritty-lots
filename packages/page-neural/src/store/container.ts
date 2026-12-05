import { usePageNeuralStore } from '@neural/store';
import { defineStore } from 'pinia';

// 容器域：容器列表、当前激活容器，以及容器的增删查改
export const useContainerStore = defineStore('page-neural-container', {
  state: () => ({
    // 当前激活的容器 id
    activeContainerId: '',
  }),
  getters: {
    // 返回当前激活的节点属性
    activeNode: (state) =>
      usePageNeuralStore().containers.find((item) => item.id === state.activeContainerId),
    // 当前容器
    activeContainer: (state) =>
      usePageNeuralStore().containers.find((item) => item.id === state.activeContainerId),
  },
  actions: {
    // 设置当前激活的节点 id
    setActiveContainerId(id: string) {
      this.activeContainerId = id;
    },
    // 删除容器
    deleteContainer(id: string) {
      const pageNeuralStore = usePageNeuralStore();
      const deleteContainer = pageNeuralStore.getContainer(id);
      console.log('删除容器', deleteContainer);
      if (!deleteContainer) {
        return false;
      }
      // 从父容器的 children 中删除
      if (deleteContainer.parentId) {
        const parent = pageNeuralStore.getContainer(deleteContainer.parentId);
        if (parent) {
          parent.children = parent.children.filter((child) => child !== id);
        }
      }
      usePageNeuralStore().containers = usePageNeuralStore().containers.filter(
        (item) => item.id !== id
      );
      this.setActiveContainerId('');
    },
  },
});

export type ContainerStore = ReturnType<typeof useContainerStore>;
