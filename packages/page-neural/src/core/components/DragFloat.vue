<script setup lang="ts">
  import { nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';

  defineOptions({ name: 'DragFloat' });

  /** 悬浮球与视口边缘的安全间距（px） */
  const EDGE_GAP = 24;
  /** 位移超过该阈值才判定为拖拽，避免误伤点击（px） */
  const DRAG_THRESHOLD = 4;

  /** 悬浮容器位置：position: fixed 的 left / top */
  const pos = reactive({ x: 0, y: 0 });
  /** 悬浮容器尺寸：用于边界限制与展开方向计算 */
  const size = reactive({ w: 0, h: 0 });
  /** 视口尺寸：随窗口变化更新 */
  const viewport = reactive({ w: window.innerWidth, h: window.innerHeight });
  /** 首帧定位完成前隐藏，避免左上角闪现 */
  const ready = ref(false);

  const floatRef = ref<HTMLElement | null>(null);

  /** 数值限制在 [min, max] 区间 */
  function clamp(value: number, min: number, max: number) {
    return Math.min(Math.max(value, min), Math.max(min, max));
  }

  /** 初次挂载：定位到视口右下角 */
  function initPosition() {
    const el = floatRef.value;
    if (!el) return;
    size.w = el.offsetWidth;
    size.h = el.offsetHeight;
    pos.x = (viewport.w - size.w - EDGE_GAP) / 2;
    pos.y = viewport.h - size.h - EDGE_GAP;
    ready.value = true;
  }

  /** 窗口尺寸变化：同步视口并保证悬浮球不越界 */
  function onResize() {
    viewport.w = window.innerWidth;
    viewport.h = window.innerHeight;
    const el = floatRef.value;
    if (el) {
      size.w = el.offsetWidth || size.w;
      size.h = el.offsetHeight || size.h;
    }
    pos.x = clamp(pos.x, 0, viewport.w - size.w);
    pos.y = clamp(pos.y, 0, viewport.h - size.h);
  }

  /** 重新测量尺寸并纠正越界位置：内容展开 / 收起后由父组件调用 */
  function refreshSize() {
    const el = floatRef.value;
    if (!el) return;
    size.w = el.offsetWidth;
    size.h = el.offsetHeight;
    pos.x = clamp(pos.x, 0, viewport.w - size.w);
    pos.y = clamp(pos.y, 0, viewport.h - size.h);
  }

  defineExpose({ refreshSize });

  // ---------- 拖拽 ----------

  const dragging = ref(false);
  let hasMoved = false;
  let dragStart = { x: 0, y: 0 };
  let dragOrigin = { x: 0, y: 0 };

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;

    dragging.value = true;
    hasMoved = false;
    dragStart = { x: event.clientX, y: event.clientY };
    dragOrigin = { x: pos.x, y: pos.y };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  }

  function onPointerMove(event: PointerEvent) {
    if (!dragging.value) return;

    const dx = event.clientX - dragStart.x;
    const dy = event.clientY - dragStart.y;

    // 未超过阈值：仍视为点击，不移动
    if (!hasMoved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    hasMoved = true;

    pos.x = clamp(dragOrigin.x + dx, 0, viewport.w - size.w);
    pos.y = clamp(dragOrigin.y + dy, 0, viewport.h - size.h);
  }

  function onPointerUp() {
    dragging.value = false;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    // 延后重置，保证紧随其后的 click 仍会被拦截
    setTimeout(() => {
      hasMoved = false;
    }, 0);
  }

  /** 拖拽结束后的 click 直接拦截，避免误触内容 */
  function onClickCapture(event: MouseEvent) {
    if (!hasMoved) return;
    event.stopPropagation();
    event.preventDefault();
  }

  onMounted(() => {
    window.addEventListener('resize', onResize);
    void nextTick(initPosition);
  });

  onBeforeUnmount(() => {
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
  });
</script>

<template>
  <div
    ref="floatRef"
    class="fixed z-5000 touch-none"
    :class="dragging ? 'cursor-grabbing' : 'cursor-grab'"
    :style="{
      left: `${pos.x}px`,
      top: `${pos.y}px`,
      visibility: ready ? 'visible' : 'hidden',
    }"
    @pointerdown="onPointerDown"
    @click.capture="onClickCapture"
  >
    <slot />
  </div>
</template>
