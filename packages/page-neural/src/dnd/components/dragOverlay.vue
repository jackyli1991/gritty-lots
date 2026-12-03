<script setup lang="ts">
  /**
   * DragOverlay 包装器：自动根据拖拽源所在 document 判断是否应该生效。
   *
   * 背景：@dnd-kit/vue 的 <DragOverlay> 只设 feedback.overlay = el，
   * 这个 el 是一个普通 div（不带 Teleport），谁 disabled=false 谁就被 Feedback 插件接管。
   * 当页面同时存在主 document 和 PiP document 两份 DragOverlay 时，
   * 必须让"与拖拽源同 document 的那一份"生效，另一份 disabled=true。
   *
   * 实现：DragOverlay 把自身 DOM ref 上的 ownerDocument 与拖拽源
   * (useDragOperation().source.element) 的 ownerDocument 比较，
   * 不一致就自动 disabled。这样无论有几份 DragOverlay，
   * 永远只有和拖拽源同 document 的那一份会被 Feedback 插件接管。
   */

  import { DragOverlay, useDragOperation } from '@dnd-kit/vue';
  import { NeuralIcon } from '@neural/components';
  import { computed, ref } from 'vue';

  const props = withDefaults(
    defineProps<{
      /** 调用方强制覆盖 disabled（例如调用方已在外部判定 ownerDocument） */
      forceDisabled?: boolean;
    }>(),
    { forceDisabled: false }
  );

  const operation = useDragOperation();

  // 捕获 DragOverlay 内部 div 的 ref（通过 Teleport 渲染后 ownerDocument 会变化）
  // @dnd-kit/vue DragOverlay 内部用 h(props.tag, { ref: overlayRef }) 渲染，
  // 外面包一层我们自己的 span/section 就能拿到最终的 DOM 引用
  const rootRef = ref<HTMLElement | null>(null);

  /** 拖拽源 element 的 ownerDocument（如果存在） */
  const sourceDoc = computed(() => operation.source?.element?.ownerDocument);

  /** 这个 DragOverlay 所在的 document（Teleport 后反映目标 document） */
  const myDoc = computed(() => rootRef.value?.ownerDocument ?? document);

  /** 真正传给底层 DragOverlay 的 disabled：ownerDocument 不匹配就禁用 */
  const effectiveDisabled = computed(() => {
    if (props.forceDisabled) return true;
    // 没有拖拽源 → 自动不 disabled（让 Feedback 正常接管）
    if (!sourceDoc.value) return false;
    // source 和 overlay 不在同 document → overlay 失效
    return sourceDoc.value !== myDoc.value;
  });
</script>

<template>
  <span ref="rootRef">
    <DragOverlay :disabled="effectiveDisabled">
      <div
        v-if="operation.source?.data"
        class="flex items-center gap-1 p-1 rounded-lg bg-(--p-primary-color) text-white cursor-grab transition-colors text-nowrap"
      >
        <NeuralIcon :name="operation.source?.data.icon || 'MousePointer'" :size="14" />
        <span class="text-xs font-medium text-white dark:text-white">{{
          operation.source?.data.name
        }}</span>
      </div>
    </DragOverlay>
  </span>
</template>
