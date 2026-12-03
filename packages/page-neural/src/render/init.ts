import type { PageNeuralStore } from '@neural/store';

export interface NeuralRenderData {
  containers?: PageNeuralStore['containers'];
  layouts?: PageNeuralStore['layouts'];
  pages?: PageNeuralStore['pages'];
  dataSources?: PageNeuralStore['dataSources'];
}

/**
 * 渲染层数据初始化：接收宿主传入的数据写入 store。
 * 幂等：若 store 已存在页面则直接返回，避免覆盖编辑态已有的运行时数据。
 * @param store page-neural store 实例
 * @param data 宿主传入的页面数据（containers / layouts / pages / dataSources）
 */
export function initRenderData(store: PageNeuralStore, data?: NeuralRenderData) {
  if (!data) return;
  if (store.pages.length) return;

  store.initData(data);
}
