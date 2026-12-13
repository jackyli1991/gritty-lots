<script setup lang="ts">
  import { NeuralIcon } from '@neural/components';
  import type { GraphEntity } from '@neural/types';
  import { Handle, Position } from '@vue-flow/core';
  import Tag from 'primevue/tag';
  import { computed } from 'vue';

  defineOptions({ name: 'GraphBaseNode' });

  /** 节点主题色：对应 PrimeVue 调色板名称 */
  type NodeTheme = 'emerald' | 'yellow' | 'rose';
  /** 节点色调：主题色 + 未连接的灰色 */
  type NodeTone = NodeTheme | 'zinc';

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
  }>();

  /** 节点强调色：未连接的非数据源节点统一灰色，其余使用传入的主题色 */
  const tone = computed<NodeTone>(() => {
    if (props.entity.type !== 'data' && !props.connected) return 'zinc';
    return props.theme;
  });

  const TONE_CLASSES = {
    emerald: {
      border: 'border-(--p-emerald-400) dark:border-(--p-emerald-500)',
      icon: 'text-(--p-emerald-500)',
      glow: 'bg-(--p-emerald-400)/40',
      ring: 'ring-(--p-emerald-400)',
      severity: 'success',
    },
    yellow: {
      border: 'border-dashed border-(--p-yellow-400) dark:border-(--p-yellow-500)',
      icon: 'text-(--p-yellow-500)',
      glow: 'bg-(--p-yellow-400)/40',
      ring: 'ring-(--p-yellow-400)',
      severity: 'warn',
    },
    rose: {
      border: 'border-(--p-rose-400) dark:border-(--p-rose-500)',
      icon: 'text-(--p-rose-500)',
      glow: 'bg-(--p-rose-400)/40',
      ring: 'ring-(--p-rose-400)',
      severity: 'danger',
    },
    zinc: {
      border: 'border-dashed border-(--p-zinc-300) dark:border-(--p-zinc-600)',
      icon: 'text-(--p-zinc-400)',
      glow: 'bg-(--p-zinc-400)/40',
      ring: 'ring-(--p-zinc-400)',
      severity: 'secondary',
    },
  } as const;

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
      <!-- 结构引用边：左右出入 -->
      <Handle id="structural-target" type="target" :position="Position.Left" />
      <Handle id="structural-source" type="source" :position="Position.Right" />

      <!-- 数据模型引用边：上方仅保留一个连接点，出入共用（数据源节点改为下方接入） -->
      <template v-if="entity.type !== 'data'">
        <Handle
          id="data-link-source"
          type="source"
          :position="Position.Top"
          class="page-data-link-handle"
        />
        <Handle
          id="data-link-target"
          type="target"
          :position="Position.Top"
          class="page-data-link-handle"
        />
      </template>
      <Handle v-else id="data-link-target-bottom" type="target" :position="Position.Bottom" />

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
