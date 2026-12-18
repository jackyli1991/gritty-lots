import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import type { App, Component } from 'vue';
import { createApp, defineAsyncComponent, h } from 'vue';

/**
 * 全局单例 QueryClient。
 * 数据寻址统一由 queryKey 决定，与组件树无关；所有 useEntityData / 取数工具共用此实例。
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      /** 30s 内视为新鲜，避免配置态频繁重取 */
      staleTime: 30_000,
      /** 无观察者后 30s 回收，等同旧方案的延迟 GC */
      gcTime: 30_000,
      retry: 1,
      /** 低代码编辑器不应因切换窗口而重新拉数据 */
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

/**
 * Devtools 组件：动态加载，生产构建不会被打进产物。
 * 通过 client prop 绑定全局单例，保证面板读取的就是运行时缓存。
 */
export const QueryDevtools: Component = defineAsyncComponent(() =>
  import('@tanstack/vue-query-devtools').then((mod) => mod.VueQueryDevtools)
);

/** 记录自动挂载的实例，避免重复 install 造成多个浮窗 */
let autoMountedApp: ReturnType<typeof createApp> | null = null;

/**
 * 开发环境下把 devtools 浮窗挂载到 body。
 * 独立 app + client prop，不依赖宿主的 provide 链路；宿主也可直接用 <QueryDevtools />。
 */
function autoMountDevtools(): void {
  if (!import.meta.env.DEV) return;
  if (typeof document === 'undefined' || autoMountedApp) return;

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.dataset.neuralQueryDevtools = 'true';
  document.body.appendChild(host);

  autoMountedApp = createApp({
    render: () => h(QueryDevtools, { client: queryClient, initialIsOpen: false }),
  });
  autoMountedApp.mount(host);
}

/** 在组件库 install 阶段注册插件，并在开发环境自动开启 devtools */
export function installQueryPlugin(app: App): void {
  app.use(VueQueryPlugin, { queryClient });
  autoMountDevtools();
}
