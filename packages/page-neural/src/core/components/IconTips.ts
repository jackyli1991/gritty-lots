import { NeuralIcon } from '@neural/components';
import Button from 'primevue/button';
import { defineComponent, h } from 'vue';

/** 打开 Lucide 图标文档：模块级稳定引用，避免每次渲染生成新闭包 */
const openLucideDocs = () => window.open('https://lucide.dev/icons', '_blank');

/**
 * 固定不变的「输入 + Lucide 文档按钮」子树。
 */
const LucideHelp = defineComponent({
  name: 'NeuralIconTipsLucideHelp',
  setup() {
    return () =>
      h('span', { class: 'flex items-center' }, [
        '输入',
        h(
          Button,
          {
            severity: 'primary',
            variant: 'text',
            size: 'small',
            onClick: openLucideDocs,
          },
          { default: () => 'Lucide 图标' }
        ),
      ]);
  },
});

/**
 * 表单项 tips：左侧「预览 + 当前图标」，右侧为固定的 Lucide 文档入口。
 * 唯一动态点是 NeuralIcon.name；其余结构已提取，更新成本压到最小。
 */
export function IconTips(slotProps: { field: { value: string } }) {
  return h('div', { class: 'flex items-center justify-between' }, [
    h('span', { class: 'flex items-center gap-1' }, [
      '预览',
      h(NeuralIcon, { name: slotProps.field.value || '', size: 18 }),
    ]),
    h(LucideHelp),
  ]);
}
