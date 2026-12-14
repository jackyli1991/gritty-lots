import { themeMode } from '@neural/data/theme';
import type {
  Container,
  DataSource,
  GraphEdge,
  GraphNode,
  LayoutSplitterNode,
  Page,
  RequestConfig,
} from '@neural/types';
import { defineStore } from 'pinia';

// 主 store：仅保留数据源列表、图节点/边数据，以及跨子 store 的数据初始化入口。
// 页面 / 容器 / 布局相关状态与方法已拆分到 page.ts / container.ts / layout.ts。
export const usePageNeuralStore = defineStore('page-neural', {
  state: () => ({
    // 页面列表
    pages: [] as Page[],
    // 布局树：初始仅一个根分隔器，其下为 2 个空面板
    layouts: [] as LayoutSplitterNode[],
    // 容器列表
    containers: [] as Container[],
    // 图节点数据：仅保留节点 id 与关联实体 id
    nodes: [] as GraphNode[],
    // 图边数据：由节点间的引用关系生成，source / target 为节点 id
    edges: [] as GraphEdge[],
    // 数据源列表
    dataSources: [] as DataSource[],
    // 低代码工具条是否展开（编辑模式）
    neuralGraphEditable: false,
    // 选中的容器 id （编辑模式下有效）
    selectedContainerId: '',
    // 选中的页面 id （编辑模式下有效）
    selectedPageId: '',
    // 请求配置（宿主传入，统一数据源请求与表单前缀）
    requestConfig: {
      baseUrl: '',
      header: {},
    } as RequestConfig,
    // 主题模式：初始化时跟随 html 上已有的 dark 类，避免与宿主首屏设置不一致
    themeMode: (typeof document !== 'undefined' &&
    document.documentElement.classList.contains(themeMode.dark)
      ? themeMode.dark
      : themeMode.light) as typeof themeMode.dark | typeof themeMode.light,
  }),
  getters: {
    // 根页面
    rootPage: (state) => state.pages.find((item) => item.isRoot),
    // 根布局
    rootLayout(state): LayoutSplitterNode | undefined {
      return state.layouts.find((item) => item.id === this.rootPage?.layoutId);
    },
    // 返回获取容器的函数
    getContainer: (state) => (id: string) => state.containers.find((item) => item.id === id),
    // 返回获取页面的函数
    getPage: (state) => (id: string) => state.pages.find((item) => item.id === id),
    // 返回获取布局的函数
    getLayout: (state) => (id: string) => state.layouts.find((item) => item.id === id),
    // 返回获取数据源的函数
    getDataSource: (state) => (id: string) => state.dataSources.find((item) => item.id === id),
    // 返回获取节点的函数
    getNode: (state) => (id: string) => state.nodes.find((item) => item.nodeId === id),
    // 返回选中的容器
    selectedContainer(state): Container | undefined {
      return this.getContainer(state.selectedContainerId);
    },
    // 返回选中的页面
    selectedPage(state): Page | undefined {
      return this.getPage(state.selectedPageId);
    },
  },
  actions: {
    // 初始化数据：分别写入页面 / 布局 / 容器 / 数据源子 store
    initData(payload: {
      containers?: Container[];
      layouts?: LayoutSplitterNode[];
      pages?: Page[];
      dataSources?: DataSource[];
      nodes?: GraphNode[];
      edges?: GraphEdge[];
    }) {
      // 初始化页面
      if (payload.pages?.length) this.pages = payload.pages;
      // 初始化布局
      if (payload.layouts?.length) this.layouts = payload.layouts;
      // 初始化容器
      if (payload.containers?.length) this.containers = payload.containers;
      // 初始化数据源
      if (payload.dataSources?.length) this.dataSources = payload.dataSources;
      // 初始化节点
      if (payload.nodes?.length) this.nodes = payload.nodes;
      // 初始化边
      if (payload.edges?.length) this.edges = payload.edges;
    },
    // 启用低代码工具条（编辑模式）：设置为 true 即可触发编辑模式
    updateNeuralGraphEditable(editable: boolean) {
      this.neuralGraphEditable = editable;
    },
    // 设置选中的容器 id （编辑模式下有效）
    setSelectedContainerId(id: string) {
      this.selectedContainerId = id;
    },
    // 设置选中的页面 id （编辑模式下有效）
    setSelectedPageId(id: string) {
      this.selectedPageId = id;
    },
    // 设置请求配置：合并宿主传入的配置，未传字段保留默认值
    setRequestConfig(config: RequestConfig) {
      this.requestConfig = { ...this.requestConfig, ...config };
    },
    // 切换主题模式：同步 html 的 dark 类，驱动 PrimeVue 暗色主题与 Tailwind dark: 样式
    toggleTheme() {
      this.themeMode = this.themeMode === themeMode.dark ? themeMode.light : themeMode.dark;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle(
          themeMode.dark,
          this.themeMode === themeMode.dark
        );
      }
    },
    // 新增数据源
    addDataSource(dataSource: DataSource) {
      this.dataSources.push(dataSource);
    },
    // 更新数据源（按 id 原地替换，保持列表顺序）
    updateDataSource(dataSource: DataSource) {
      const index = this.dataSources.findIndex((item) => item.id === dataSource.id);
      if (index !== -1) {
        this.dataSources[index] = dataSource;
      }
    },
    // 删除数据源
    deleteDataSource(id: string) {
      this.dataSources = this.dataSources.filter((item) => item.id !== id);
    },
  },
});

export type PageNeuralStore = ReturnType<typeof usePageNeuralStore>;
