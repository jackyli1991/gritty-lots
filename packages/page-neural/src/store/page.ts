import { createPage } from '@neural/core/forms/page';
import { generateSplitterNode } from '@neural/core/layout/utils';
import { usePageNeuralStore } from '@neural/store';
import { useLayoutStore } from '@neural/store/layout';
import type { Page } from '@neural/types';
import { defineStore } from 'pinia';

// 页面域：页面列表、当前激活页面、低代码工具条编辑开关
export const usePageStore = defineStore('page-neural-page', {
  state: () => ({}),
  actions: {
    // 设置是否进入编辑模式（工具条展开即编辑模式）
    startGraph(editable: boolean) {
      console.log('进入编辑模式', editable);
      const pageNeuralStore = usePageNeuralStore();
      pageNeuralStore.updateNeuralGraphEditable(editable);
      const pages = pageNeuralStore.pages;
      // 初始化页面
      if (!pages.length) {
        const newPage = createPage({});
        newPage.isRoot = true;
        newPage.name = '首页';
        this.addPage(newPage);
      }
      const rootPage = pages.find((item) => item.isRoot);
      if (!rootPage) {
        throw new Error('根页面不存在');
      }
      pageNeuralStore.setSelectedPageId(rootPage.id);
    },
    // 新增页面：为其生成独立的根布局并自动切换到该页面
    addPage(page: Page) {
      const pageNeuralStore = usePageNeuralStore();
      const layoutStore = useLayoutStore();
      const layout = generateSplitterNode({ layout: 'vertical' });
      pageNeuralStore.layouts.push(layout);
      // 关联页面布局
      page.layoutId = layout.id;
      pageNeuralStore.pages.push(page);
      layoutStore.setLayoutEditorVisible(true);
      pageNeuralStore.setSelectedPageId(page.id);
    },
    // 更新页面：传入的新对象仅用于同步字段，原页面对象与 props 对象的引用保持不变
    updatePage(page: Page) {
      const pageNeuralStore = usePageNeuralStore();
      // 页面级字段与属性字段分开，剩余字段（如表单提交的扁平属性）归入 props
      const { id, name, description, ...flatProps } = page;
      // 表单提交的数据可能不含 id，此时回退到当前选中页面
      const target = pageNeuralStore.pages.find(
        (item) => item.id === (id || pageNeuralStore.selectedPageId)
      );
      if (!target) {
        return;
      }

      // 页面级字段原地赋值，保持页面对象引用不变
      if (name) target.name = name;
      if (description) target.description = description;
      // 属性原地合并，保持 props 对象引用不变
      Object.assign(target.props, flatProps);
    },
    // 设置当前激活页面的布局锁定状态
    setLayoutLock(locked: boolean) {
      const pageNeuralStore = usePageNeuralStore();
      if (pageNeuralStore.selectedPageId) {
        const index = pageNeuralStore.pages.findIndex(
          (item) => item.id === pageNeuralStore.selectedPageId
        );
        if (index !== -1) {
          pageNeuralStore.pages[index].layoutLock = locked;
        }
      }
    },
  },
});

export type PageStore = ReturnType<typeof usePageStore>;
