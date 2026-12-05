import { createPage } from '@neural/core/forms/page';
import { generateSplitterNode } from '@neural/core/layout/utils';
import { usePageNeuralStore } from '@neural/store';
import { useLayoutStore } from '@neural/store/layout';
import type { Page } from '@neural/types';
import { defineStore } from 'pinia';

// 页面域：页面列表、当前激活页面、低代码工具条编辑开关
export const usePageStore = defineStore('page-neural-page', {
  state: () => ({
    // 当前激活的页面 id
    activePageId: '',
  }),
  getters: {
    // 返回获取页面的函数
    getPage: () => (id: string) => {
      return usePageNeuralStore().pages.find((item) => item.id === id);
    },
    // 当前页面
    activePage: (state) => {
      return usePageNeuralStore().pages.find((item) => item.id === state.activePageId);
    },
  },
  actions: {
    // 设置当前激活的页面 id
    setActivePageId(id: string) {
      this.activePageId = id;
    },
    // 设置是否进入编辑模式（工具条展开即编辑模式）
    startGraph(editable: boolean) {
      console.log('进入编辑模式', editable);
      const pageNeuralStore = usePageNeuralStore();
      const layoutStore = useLayoutStore();
      pageNeuralStore.updateNeuralGraphEditable(editable);
      const pages = pageNeuralStore.pages;
      // 初始化页面
      if (!pages.length) {
        const newPage = createPage({});
        newPage.isRoot = true;
        newPage.name = '首页';
        this.addPage(newPage);
        layoutStore.setLayoutEditorVisible(true);
      }
      this.setActivePageId(pages[0].id);
    },
    // 新增页面：为其生成独立的根布局并自动切换到该页面
    addPage(page: Page) {
      const layout = generateSplitterNode({ layout: 'vertical' });
      usePageNeuralStore().layouts.push(layout);
      // 关联页面布局
      page.layoutId = layout.id;
      usePageNeuralStore().pages.push(page);
      this.activePageId = page.id;
    },
    // 更新页面
    updatePage(page: Page) {
      const index = usePageNeuralStore().pages.findIndex((item) => item.id === page.id);
      if (index !== -1) {
        usePageNeuralStore().pages[index] = page;
      }
    },
    // 设置当前激活页面的布局锁定状态
    setLayoutLock(locked: boolean) {
      if (this.activePageId) {
        const index = usePageNeuralStore().pages.findIndex((item) => item.id === this.activePageId);
        if (index !== -1) {
          usePageNeuralStore().pages[index].layoutLock = locked;
        }
      }
    },
  },
});

export type PageStore = ReturnType<typeof usePageStore>;
