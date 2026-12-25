import type {
  Container,
  LayoutSplitterNode,
  Page,
  DataSource,
  GraphNode,
  GraphEdge,
} from '@neural/types';

// 页面
export const initialPages: Page[] = [
  {
    id: 'page-XX7wrggyZlWa',
    name: '首页',
    type: 'page',
    description: '',
    layoutLock: true,
    isRoot: true,
    layoutId: 'layout-40HMT0C5kuZ8',
    props: {
      dataSourceList: [
        {
          mode: 'source',
          sourceId: 'data-793ee1e54167',
          params: { _key: '1' },
          customJson: '',
          immediate: false,
        },
        {
          mode: 'source',
          sourceId: 'data-dd9b41dc5d98',
          params: {},
          customJson: '',
          immediate: true,
        },
        {
          mode: 'custom',
          customJson: '[{ "name": "自定义数据"}]',
          sourceId: 'customData-JfjVHe566hdr',
          immediate: false,
        },
      ],
      backgroundModel: {
        backgroundColor: '#fff',
        backgroundImage: '',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center center',
        backgroundSize: 'contain',
        backgroundOrigin: 'padding-box',
        backgroundClip: 'border-box',
        scale: [1, 1],
      },
    },
  },
];

// 布局
export const initialLayouts: LayoutSplitterNode[] = [
  {
    id: 'layout-fQuEfFlc2lyf',
    name: '垂直分隔器',
    type: 'splitter',
    layout: 'vertical',
    gap: 0,
    children: [
      {
        id: 'layout-anARASoXXuLf',
        name: '面板',
        type: 'splitterPanel',
        useUnit: '%',
        sizeValue: 50,
        percentage: 50,
        containerType: 'normal',
        containerId: 'container-jyy4Oz61-kKw',
        children: [],
      },
      {
        id: 'layout-StheMTkWkaNy',
        name: '面板',
        type: 'splitterPanel',
        useUnit: '%',
        sizeValue: 50,
        percentage: 50,
        containerType: 'normal',
        containerId: 'container-l5kF8KaER3K8',
        children: [],
      },
    ],
  },
  {
    id: 'layout-40HMT0C5kuZ8',
    name: '垂直分隔器',
    type: 'splitter',
    layout: 'vertical',
    gap: 0,
    children: [
      {
        id: 'layout-qpB5GBgQShng',
        name: '面板',
        type: 'splitterPanel',
        useUnit: '%',
        sizeValue: 50,
        percentage: 50,
        containerType: 'normal',
        containerId: 'container-jyjO6PJzbT9N',
        children: [],
      },
      {
        id: 'layout-7z2q7xh-0KiE',
        name: '面板',
        type: 'splitterPanel',
        useUnit: '%',
        sizeValue: 50,
        percentage: 50,
        containerType: 'normal',
        containerId: 'container-Xjn1cZV23pmN',
        children: [],
      },
    ],
  },
];

// 容器
export const initialContainers: Container[] = [
  {
    id: 'container-jyjO6PJzbT9N',
    name: '面板',
    type: 'container',
    subType: 'normal',
    parentId: '',
    props: {
      boxModel: {
        margin: { top: 0, right: 0, bottom: 0, left: 0 },
        border: {
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          style: 'solid',
          color: '',
        },
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        width: 100,
        height: 100,
        borderRadius: {
          topLeft: 0,
          topRight: 0,
          bottomRight: 0,
          bottomLeft: 0,
        },
        units: {
          margin: 'px',
          border: 'px',
          padding: 'px',
          width: '%',
          height: '%',
        },
      },
      backgroundModel: {
        backgroundColor: '#fff',
        backgroundImage: '',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center center',
        backgroundSize: 'contain',
        backgroundOrigin: 'padding-box',
        backgroundClip: 'border-box',
        scale: [1, 1],
      },
      dataModel: {
        mode: 'source',
        referenceId: '',
        sourceId: '',
        params: {},
        responseField: '',
        customJson: '',
      },
      containerModel: {},
    },
    children: [],
  },
  {
    id: 'container-Xjn1cZV23pmN',
    name: '面板',
    type: 'container',
    subType: 'normal',
    parentId: '',
    props: {
      boxModel: {
        margin: { top: 0, right: 0, bottom: 0, left: 0 },
        border: {
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          style: 'solid',
          color: '',
        },
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
        width: 100,
        height: 100,
        borderRadius: {
          topLeft: 0,
          topRight: 0,
          bottomRight: 0,
          bottomLeft: 0,
        },
        units: {
          margin: 'px',
          border: 'px',
          padding: 'px',
          width: '%',
          height: '%',
        },
      },
      backgroundModel: {
        backgroundColor: '#fff',
        backgroundImage: '',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center center',
        backgroundSize: 'contain',
        backgroundOrigin: 'padding-box',
        backgroundClip: 'border-box',
        scale: [1, 1],
      },
      dataModel: {
        mode: 'reference',
        referScope: '@page',
        referenceId: '',
        responseField: '',
      },
      containerModel: {},
    },
    children: [],
  },
];

// 数据源
export const initialDataSources: DataSource[] = [
  {
    id: 'data-793ee1e54167',
    name: '盘点明细列表查询',
    type: 'http',
    url: 'https://fssc.gbuilderchina.com/testapi/inventory/execute/getPageList',
    method: 'GET',
    responseField: 'result',
    json: '{}',
    headers: {},
    params: {},
  },
  {
    id: 'data-dd9b41dc5d98',
    name: '发票来源',
    type: 'json',
    json: '[\n  { "label": "手工录入", "value": 1 },\n  { "label": "API采集", "value": 2 },\n  { "label": "OCR识别", "value": 3 }\n]',
  },
  {
    id: 'data-dcd6e8d210244',
    name: '是否绑定',
    type: 'json',
    json: '{\n  "1": "展厅显示",\n  "0": {\n    "label": "否"\n  }\n}',
  },
  {
    id: 'data-cJp9kmq7MIU2',
    name: '盘点计划列表查询',
    type: 'http',
    url: 'https://fssc.gbuilderchina.com/testapi/inventory/plan/getPageList',
    method: 'GET',
    responseField: 'result',
    headers: {},
    params: {},
  },
  {
    id: 'data-zfrtJ-HHelzL',
    name: '资产列表',
    type: 'http',
    url: 'https://fssc.gbuilderchina.com/testapi/asset/assetList/getPageList',
    method: 'GET',
    responseField: 'result',
    headers: {},
    params: {},
  },
  {
    id: 'data-9jPzYAaACSMx',
    name: '资产状态',
    type: 'json',
    json: '[\n  { "label": "在用", "value": 1 },\n  { "label": "闲置", "value": 2 },\n  { "label": "维修", "value": 3 },\n  { "label": "报废", "value": 4 },\n  { "label": "已处置", "value": 5 }\n]',
  },
];

// 节点
export const initialNodes: GraphNode[] = [];

// 边
export const initialEdges: GraphEdge[] = [];
