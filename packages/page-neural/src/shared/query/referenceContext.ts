import { REFERENCE_SCOPES } from '@neural/data/const';
import { usePageNeuralStore } from '@neural/store';
// import type { DataModelOptions } from '@neural/types';
import type { ReferenceScope } from '@neural/types/dataModel';
import { inject, provide, type InjectionKey, type MaybeRefOrGetter, toValue } from 'vue';

/** 引用上下文：相对符号解析所需的宿主实体信息 */
export interface ReferenceContext {
  /** 当前页面 id，@page 的落点 */
  pageId?: string;
  /** 当前容器 id，@current 的落点（列取数时为宿主表格容器） */
  containerId?: string;
}

/** 组件树注入键（值为 getter / ref，保持响应式） */
export const REFERENCE_CONTEXT_KEY: InjectionKey<MaybeRefOrGetter<ReferenceContext>> = Symbol(
  'neural-reference-context'
);

/** 组件内提供引用上下文（渲染态），接受 getter 以保持响应式 */
export function provideReferenceContext(context: MaybeRefOrGetter<ReferenceContext>): void {
  provide(REFERENCE_CONTEXT_KEY, context);
}

/**
 * 组件内读取祖先提供的引用上下文，返回 getter。
 * 非组件环境返回一个恒为空对象的 getter，避免 inject 警告。
 */
export function injectedReferenceContext(): () => ReferenceContext {
  const injected = inject(REFERENCE_CONTEXT_KEY, undefined);
  return () => (injected ? (toValue(injected) ?? {}) : {});
}

/** 从 store 推导编辑态上下文（非组件环境兜底） */
export function storeReferenceContext(): ReferenceContext {
  const store = usePageNeuralStore();
  return {
    pageId: store.selectedPageId || store.rootPage?.id,
    containerId: store.selectedContainerId,
  };
}

/** 合并上下文：注入值优先，缺省回退到 store 推导值 */
export function effectiveContext(injected?: ReferenceContext): ReferenceContext {
  const fallback = storeReferenceContext();
  return {
    pageId: injected?.pageId ?? fallback.pageId,
    containerId: injected?.containerId ?? fallback.containerId,
  };
}

/** 读取注入 getter 并合并 store 兜底，供 computed 内调用 */
export function resolveInjectedContext(getter: () => ReferenceContext): ReferenceContext {
  return effectiveContext(getter());
}

/** 判断字符串是否为相对符号 */
export function isReferenceScope(value: string | undefined): value is ReferenceScope {
  return value === REFERENCE_SCOPES.page || value === REFERENCE_SCOPES.current;
}

/**
 * 把单个引用符号解析成绝对实体 id。
 * 非符号（含旧数据中的绝对 id）原样返回，保证历史配置兼容。
 */
export function resolveReferenceScope(
  referScope: ReferenceScope | undefined,
  context: ReferenceContext
): string | undefined {
  if (referScope === REFERENCE_SCOPES.page) return context.pageId;
  if (referScope === REFERENCE_SCOPES.current) return context.containerId;
  return referScope;
}
