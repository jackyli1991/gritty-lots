# Pages / Layouts / Containers / DataSources 直接引用关系说明

本文描述四类实体之间「谁直接引用谁」，不涉及渲染或实现方案。

## 1. 四类实体

| 类别   | 数组                 | 数量 | id 前缀     | 作用                                         |
| ------ | -------------------- | ---: | ----------- | -------------------------------------------- |
| 页面   | `initialPages`       |    2 | `page`      | 页面根节点，`isRoot` 标记首页                |
| 布局   | `initialLayouts`     |    2 | `layout`    | 分隔器树，`children[]` 为面板                |
| 容器   | `initialContainers`  |    4 | `container` | 具体渲染单元（tabs / form / table / normal） |
| 数据源 | `initialDataSources` |    6 | `data`      | http 或 json 取数配置                        |

## 2. 引用字段一览

四类实体之间通过以下 6 类字段产生直接引用，没有其它隐式关联。

| 字段                                         | 所在实体               | 指向                    | 含义                           |
| -------------------------------------------- | ---------------------- | ----------------------- | ------------------------------ |
| `layoutId`                                   | Page                   | Layout                  | 页面使用哪棵布局树             |
| `children[].containerId`                     | Layout 的面板          | Container               | 面板挂载哪个容器               |
| `props.dataModel.sourceId`                   | Page / Container / 列  | DataSource              | 从数据源直接取数               |
| `props.dataModel.referenceId`                | Page / Container / 列  | Page 或 Container       | 复用另一实体的数据（引用模式） |
| `containerModel.tabMaps[].referenceId`       | Container（tabs）      | Page                    | tab 的内容页                   |
| `columns[].dataModel.sourceId / referenceId` | Container（table）的列 | DataSource 或 Container | 列级独立取数配置               |

按引用方向归纳：

```
Page ──layoutId──▶ Layout ──containerId──▶ Container ──sourceId──▶ DataSource
  │                                          │
  └──sourceId──▶ DataSource                  ├──referenceId──▶ Page / Container
                                             └──tabMaps[].referenceId──▶ Page
```

- Page 只引用 Layout 和 DataSource；
- Layout 只引用 Container；
- Container 引用 Page、Container（自身或其它）、DataSource；
- DataSource 不引用任何人，是链路终点。

## 3. 引用校验注意事项

- `render/utils/common.ts` 的 `getNodeTypeById()` 用 `id.split('-')[0]` 判定实体类型，白名单为 `page / layout / container / node / edge / column / button / data`。

- 不在白名单内的未知类型，在节点上给出错误提示；
