<!--
ReferenceRender 引用渲染（渲染层）
按 referenceId 识别节点类型，渲染对应的页面 / 容器，无法识别时给出占位提示
-->
<script setup lang="ts">
  import { nodeTypes } from '@neural/data/const';
  import ContainerRender from '@neural/render/container/index.vue';
  import PageRender from '@neural/render/page/index.vue';
  import { getNodeTypeById } from '@neural/render/utils/common';
  import StatusPlaceholder from '@neural/shared/components/statusPlaceholder/index.vue';
  import type { Component } from 'vue';
  import { computed } from 'vue';

  defineOptions({
    name: 'NeuralReferenceRender',
  });

  interface ReferenceRenderProps {
    /** 被引用节点 id（容器 / 页面节点） */
    referenceId?: string;
  }

  const props = defineProps<ReferenceRenderProps>();

  /** 占位提示统一居中展示 */
  const PLACEHOLDER_CLASS = 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';

  /** 引用 id → 渲染组件与入参 */
  const renderNode = computed<{ component: Component; props: Record<string, any> }>(() => {
    if (!props.referenceId) {
      return {
        component: StatusPlaceholder,
        props: { class: PLACEHOLDER_CLASS, status: 'configuration', text: '无引用内容' },
      };
    }

    const nodeType = getNodeTypeById(props.referenceId);
    if (nodeType === nodeTypes.container) {
      return { component: ContainerRender, props: { id: props.referenceId } };
    }
    if (nodeType === nodeTypes.page) {
      return { component: PageRender, props: { id: props.referenceId } };
    }
    return {
      component: StatusPlaceholder,
      props: {
        class: PLACEHOLDER_CLASS,
        status: 'configuration',
        text: `未识别的内容类型：${props.referenceId}`,
      },
    };
  });
</script>

<template>
  <component :is="renderNode.component" v-bind="renderNode.props" />
</template>
