import { insertNodeAt, removeNode, useSortable } from '@vueuse/integrations/useSortable';
import { toValue, watch, type MaybeRefOrGetter } from 'vue';

/** 拖拽项移动事件（仅声明本封装用到的字段） */
interface SortableMoveEvent {
  oldIndex: number | null;
  oldDraggableIndex: number | null;
  newDraggableIndex: number | null;
  item: HTMLElement;
  from: HTMLElement;
}

interface UseSortableListOptions {
  /** 拖拽结束回调：from / to 均为可拖拽项在可见列表中的索引 */
  onMove: (from: number, to: number) => void;
  /** 是否禁用拖拽（如搜索过滤时，避免可见索引与真实索引错位） */
  disabled?: MaybeRefOrGetter<boolean>;
}

/**
 * 基于 VueUse useSortable 的列表拖拽排序：可拖拽元素需带 data-sortable-item 标记。
 * 说明：@vueuse/integrations 14.x 的 UseSortableOptions 依赖 sortablejs 的 Options 类型，
 * 与当前 @types/sortablejs 的 `export =` 声明不兼容（解析为空接口），故此处以 any 透传原生选项。
 */
export function useSortableList(
  el: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options: UseSortableListOptions
) {
  const { option } = useSortable(el, [], {
    animation: 150,
    draggable: '[data-sortable-item]',
    watchElement: true,
    disabled: options.disabled !== undefined ? toValue(options.disabled) : false,
    onUpdate(event: SortableMoveEvent) {
      const from = event.oldDraggableIndex;
      const to = event.newDraggableIndex;
      if (from == null || to == null || from === to) return;
      // 先还原 Sortable 对 DOM 的直接移动，交由 Vue 按新数组顺序重新渲染，避免双写错位
      removeNode(event.item);
      insertNodeAt(event.from, event.item, event.oldIndex ?? 0);
      options.onMove(from, to);
    },
  } as any);

  if (options.disabled !== undefined) {
    watch(
      () => toValue(options.disabled!),
      (disabled) => option('disabled', disabled),
      { immediate: true }
    );
  }

  return { option };
}
