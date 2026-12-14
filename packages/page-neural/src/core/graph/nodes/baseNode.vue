<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import type { GraphEntity } from '@neural/types';
  import { Handle, Position } from '@vue-flow/core';
  import Tag from 'primevue/tag';
  import { computed } from 'vue';

  import { isHandleVisible, type GraphHandles } from '../actions';
  import { TONE_CLASSES, type NodeTheme, type NodeTone } from '../config';

  defineOptions({ name: 'GraphBaseNode' });

  const props = defineProps<{
    entity: GraphEntity;
    referenced: boolean;
    connected: boolean;
    selected: boolean;
    icon: string;
    /** 使用的主题色 */
    theme: NodeTheme;
    /** 是否显示主题色背景 */
    showBgColor?: boolean;
    /** 四向句柄配置：未提供时沿用原有静态句柄 */
    handles?: GraphHandles;
  }>();

  /** 未提供句柄配置时的默认规则：上下方向按节点类型区分数据模型引用边 */
  const defaultHandles = computed<GraphHandles>(() => ({
    left: true,
    right: true,
    top: props.entity.type !== 'data',
    bottom: props.entity.type === 'data',
  }));

  /** 当前生效的句柄配置 */
  const resolvedHandles = computed<GraphHandles>(() => props.handles ?? defaultHandles.value);

  /** 指定方向的句柄是否显示：有值或为 true 时显示，否则隐藏 */
  function showHandle(side: keyof GraphHandles): boolean {
    return isHandleVisible(resolvedHandles.value[side]);
  }

  /** 节点强调色：未连接的非数据源节点统一灰色，其余使用传入的主题色 */
  const tone = computed<NodeTone>(() => {
    if (props.entity.type !== 'data' && !props.connected) return 'zinc';
    return props.theme;
  });

  const toneClass = computed(() => TONE_CLASSES[tone.value]);

  /** 主题色浅色背景：仅在开启 showBgColor 时使用 */
  const TONE_BG_CLASSES: Record<NodeTone, string> = {
    emerald: 'bg-(--p-emerald-50) dark:bg-(--p-emerald-950)',
    yellow: 'bg-(--p-yellow-50) dark:bg-(--p-yellow-950)',
    rose: 'bg-(--p-rose-50) dark:bg-(--p-rose-950)',
    zinc: 'bg-(--p-zinc-50) dark:bg-(--p-zinc-950)',
  };

  /** 数据源节点未引用时保持虚线边框 */
  const borderStyleClass = computed(() =>
    tone.value === 'rose' && !props.referenced ? 'border-dashed' : ''
  );

  /** 节点背景：开启 showBgColor 时使用主题色浅色背景，否则使用默认卡片背景 */
  const surfaceClass = computed(() =>
    props.showBgColor ? TONE_BG_CLASSES[tone.value] : 'bg-white dark:bg-gray-900'
  );
</script>

<template>
  <!-- 公共节点基座：所有类型节点共用外观，样式统一在此调整 -->
  <div class="relative w-56">
    <!-- 选中态：环绕节点的动态光晕 -->
    <span
      v-if="selected"
      aria-hidden="true"
      class="pointer-events-none absolute -inset-1.5 rounded-xl opacity-70 blur-md animate-pulse"
      :class="toneClass.glow"
    />

    <div
      class="relative rounded-lg border shadow-sm transition-shadow"
      :class="[
        surfaceClass,
        toneClass.border,
        borderStyleClass,
        selected ? ['ring-2', toneClass.ring] : '',
      ]"
    >
      <!-- 结构引用边：左右出入（按句柄配置显示） -->
      <Handle
        v-if="showHandle('left')"
        id="structural-target"
        type="target"
        :position="Position.Left"
      />
      <Handle
        v-if="showHandle('right')"
        id="structural-source"
        type="source"
        :position="Position.Right"
      />

      <!-- 数据模型引用边：上下出入（按句柄配置显示） -->
      <Handle
        v-if="showHandle('top')"
        id="data-link-source"
        type="source"
        :position="Position.Top"
        class="page-data-link-handle"
      />
      <Handle
        v-if="showHandle('top')"
        id="data-link-target"
        type="target"
        :position="Position.Top"
        class="page-data-link-handle"
      />
      <Handle
        v-if="showHandle('bottom')"
        id="data-link-target-bottom"
        type="target"
        :position="Position.Bottom"
      />

      <div class="flex items-center gap-2 border-b border-gray-100 px-2 py-2 dark:border-gray-800">
        <NeuralIcon :name="icon" :size="14" class="shrink-0" :class="toneClass.icon" @click.stop />
        <Tag
          :value="entity.typeLabel"
          :severity="toneClass.severity"
          class="shrink-0 px-1 py-0 text-[10px]"
        />
        <div class="flex min-w-0 flex-col gap-0.5">
          <span class="truncate text-xs font-medium text-gray-800 dark:text-gray-100 leading-none">
            {{ entity.name }}
          </span>
          <span class="truncate font-mono text-[8px] text-gray-400 leading-none">{{
            entity.id
          }}</span>
        </div>
      </div>

      <div class="flex flex-col gap-1 px-3 py-2">
        <span
          v-if="entity.subTypeLabel"
          class="truncate text-[10px] text-gray-500 dark:text-gray-400"
        >
          {{ entity.subTypeLabel }}
        </span>
        <span
          v-if="entity.description"
          class="truncate text-[10px] text-gray-500 dark:text-gray-400"
        >
          {{ entity.description }}
        </span>
        <span v-if="!referenced" class="truncate text-[10px] text-yellow-500">未被引用</span>
      </div>
    </div>
  </div>
</template>
