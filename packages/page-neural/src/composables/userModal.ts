import { NeuralForm, NeuralIcon } from '@neural/components';
import { overlayTargetKey } from '@neural/composables/overlayTarget';
import { createWindowSession, type WindowSession } from '@neural/composables/windowSession';
import { useNeuralConfirm } from '@neural/core/confirmDialog.vue';
import DragOverlay from '@neural/dnd/components/dragOverlay.vue';
import type { PageNeuralStore } from '@neural/store';
import type { ModalOptions, FormOptions } from '@neural/types';
import { getPlaceholderValue } from '@neural/utils';
import { merge } from 'lodash-es';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Drawer from 'primevue/drawer';
import ToggleButton from 'primevue/togglebutton';
import vTooltip from 'primevue/tooltip';
import type { Component, PropType, VNode } from 'vue';
import { ref, computed, defineComponent, h, provide, Teleport, withDirectives } from 'vue';

interface UserModalOptions {
  formMaps: Record<string, { formConfig: FormOptions; modalConfig: ModalOptions }>;
  store: PageNeuralStore;
  onShow?: (key: string) => void;
  onHide?: (key: string) => void;
}

interface OpenModalOptions {
  key: string; // 节点类型  格式为 'type[.subType]' 如果只有type 则显示全部formConfig.schema 如果有subType 则显示subType对应的formConfig.schema
  props?: Record<string, any>; // 节点props数据
  nodeData?: Record<string, any>; // 节点完整数据
  modalConfig?: Partial<ModalOptions>; // 自定义弹窗配置
  formConfig?: Partial<FormOptions>; // 自定义表单配置
}

/** 渲染载体：drawer-抽屉 dialog-弹窗 window-独立窗口 */
type ModalCarrier = 'drawer' | 'dialog' | 'window';

// 单个弹窗实例的状态
interface ModalEntry {
  id: number; // 实例唯一标识，作为 vnode key 保证 Dialog 不被重建
  key: string; // 弹窗 key（openModal 传入的 key，同 key 复用同一实例）
  visible: boolean;
  nodeProps: Record<string, any>; // 节点props数据
  nodeFullData: Record<string, any>; // 节点完整数据
  selfModalConfig: Record<string, any>; // 自定义弹窗配置
  selfFormConfig: Partial<FormOptions>; // 自定义表单配置
  fieldSetCollapsable: boolean; // 表单手风琴模式控制变量
  carrier: ModalCarrier; // 当前渲染载体
  windowReady: boolean; // 独立窗口是否已就绪（可渲染 Teleport）
  windowFailed: boolean; // 独立窗口创建失败，已降级为备用载体
}

// 默认弹窗配置
const defaultModalConfig = {
  // 抽屉draw
  drawer: {
    position: 'right',
    showCloseIcon: true,
    // modal: false,
    class: '!w-[32rem]',
    pt: {
      header: {
        class: 'py-2!',
      },
      title: {
        class: 'text-sm!',
      },
    },
  },
  // 弹窗dialog
  dialog: {
    position: 'center',
    showCloseIcon: true,
    modal: true,
    class: '!w-[50%]',
    dismissableMask: true,
    pt: {
      header: {
        class: 'py-2!',
      },
      title: {
        class: 'text-sm!',
      },
    },
  },
};

// 从formConfig中根据nodeKeys获取对应的schema
function getFormConfig(
  formConfig: FormOptions,
  selfFormConfig: Partial<FormOptions>,
  schemaName: string
) {
  const config = merge({}, formConfig, selfFormConfig);
  // lodash merge 会深拷贝普通对象，组件定义对象被克隆后引用发生变化，
  // 会让 h() 每次渲染都视为新的组件类型从而重新挂载面板，导致面板内部状态（如选中项）丢失，
  // 因此这里还原为原始组件引用
  config.connectedComponent = selfFormConfig.connectedComponent ?? formConfig.connectedComponent;
  if (!schemaName) return config;
  const schema = config.schema.find((item: any) => item.schemaName === schemaName);
  if (!schema) return config;
  const isFormGroup = schema.formGroup;
  return {
    ...config,
    schema: isFormGroup ? schema.children || [] : schema,
  };
}

// 更新弹窗配置
function getSchemaModalConfig(formConfig: FormOptions, schemaName: string) {
  const schema = formConfig.schema.find((item: any) => item.schemaName === schemaName);
  if (schema) {
    const modalConfig = schema.modalConfig || {};
    return modalConfig;
  }
  return {};
}

function getModalHeader(
  modalConfig: Omit<ModalOptions, 'component'>,
  formConfig: FormOptions,
  schemaName: string,
  nodeFullData: Record<string, any>
) {
  let title = nodeFullData?.name || modalConfig.header || '配置';
  if (!schemaName) return title;
  const schema = formConfig.schema.find((item: any) => item.schemaName === schemaName);
  return schema?.label ? `${title} - ${schema.label}` : title;
}

// 独立窗口面板的覆盖层目标提供者
const OverlayTargetProvider = defineComponent({
  name: 'NeuralOverlayTargetProvider',
  props: {
    target: { type: Object as PropType<HTMLElement>, required: true },
  },
  setup(props, { slots }) {
    provide(overlayTargetKey, props.target);
    return () => slots.default?.() ?? null;
  },
});

/**
 * 自定义弹窗组件
 * 支持同时打开多个弹窗：不同 key 的弹窗并存，相同 key 复用已有实例并更新数据
 * 支持 component: 'window' 在独立窗口（PiP / 空白弹窗）中渲染，不可用时自动降级
 * @param options 弹窗组件选项
 * @returns 弹窗组件实例
 */
export function useModal(options: UserModalOptions) {
  // 所有已打开的弹窗实例（含关闭动画进行中的）
  const modalEntries = ref<ModalEntry[]>([]);
  let modalSeq = 0;

  // 独立窗口会话，key 为弹窗实例 id；Window/DOM 不放入响应式状态
  const windowSessions = new Map<number, WindowSession>();

  // 弹窗确认弹窗
  const { neuralConfirm } = useNeuralConfirm();

  // 合并后的弹窗配置（提前判断载体，窗口创建必须保留用户手势）
  function resolveModalConfig(
    nodeKey: string,
    selfConfig: Record<string, any>
  ): Record<string, any> {
    const base = options.formMaps[nodeKey]?.modalConfig ?? {};
    return merge({}, base, selfConfig) as Record<string, any>;
  }

  // 关闭动画结束（after-hide）后移除实例，避免不可见 Dialog 堆积
  function removeEntry(entry: ModalEntry) {
    const session = windowSessions.get(entry.id);
    if (session) {
      windowSessions.delete(entry.id);
      session.cleanup();
    }
    modalEntries.value = modalEntries.value.filter((item) => item.id !== entry.id);
  }

  function closeEntry(entry: ModalEntry, visible: boolean) {
    const session = windowSessions.get(entry.id);
    if (session) {
      windowSessions.delete(entry.id);
      session.cleanup();
    }

    // 独立窗口没有关闭动画，直接移除并回调
    if (entry.carrier === 'window' && !visible) {
      entry.visible = false;
      removeEntry(entry);
      options.onHide?.(entry.key);
      return;
    }

    const timer = setTimeout(() => {
      entry.visible = visible;
      clearTimeout(timer);
    }, 100);
  }

  /** 打开独立窗口；失败时降级为 drawer/dialog */
  function openWindowCarrier(entry: ModalEntry, mergedConfig: Record<string, any>) {
    const fallback: 'drawer' | 'dialog' =
      mergedConfig.windowFallback === 'dialog' ? 'dialog' : 'drawer';
    const [nodeKey, schemaName] = entry.key.split('.');
    const formConfig = options.formMaps[nodeKey]?.formConfig;

    const title =
      mergedConfig.window?.title ||
      (formConfig
        ? getModalHeader(mergedConfig, formConfig, schemaName, entry.nodeFullData)
        : mergedConfig.header) ||
      '配置';

    void createWindowSession({
      width: mergedConfig.window?.width,
      height: mergedConfig.window?.height,
      title,
      onClose: () => {
        // 用户手动关闭窗口 → 关闭对应弹窗条目
        closeEntry(entry, false);
      },
    }).then((session) => {
      // 创建期间条目已被移除（窗口失败或已关闭）
      if (!modalEntries.value.includes(entry)) {
        session?.cleanup();
        return;
      }
      if (!session) {
        // 不支持 / 被拦截 / 非用户手势 → 降级
        entry.carrier = fallback;
        entry.windowFailed = true;
        console.warn(`[Neural] 独立窗口不可用，已降级为 ${fallback}`);
        return;
      }
      windowSessions.set(entry.id, session);
      entry.windowReady = true;
      options.onShow?.(entry.key);
    });
  }

  /** 标题 + 风琴切换 + 删除按钮 */
  function createHeaderVNode(
    entry: ModalEntry,
    restModalConfig: Record<string, any>,
    formConfig: FormOptions,
    schemaName: string,
    windowMode: boolean
  ): VNode {
    // 删除按钮配置
    const deleteConfig = {
      enable: false,
      message: '确认删除吗？',
      label: '删除',
      ...restModalConfig.delete,
    };

    // 手风琴模式配置
    const collapseConfig = {
      enable: false,
      defaultCollapsed: true,
      ...restModalConfig.collapse,
    };

    // 表单手风琴模式，取配置值
    entry.fieldSetCollapsable = collapseConfig.defaultCollapsed ?? true;

    // 标题节点：悬浮显示节点完整数据中的 id（独立窗口内 tooltip 会落到主窗口，故跳过）
    const titleId = entry.nodeFullData?.id;
    const titleText = h(
      'span',
      { class: 'text-sm font-bold' },
      getModalHeader(
        restModalConfig as Omit<ModalOptions, 'component'>,
        formConfig,
        schemaName,
        entry.nodeFullData
      )
    );
    const titleNode =
      !windowMode && titleId
        ? withDirectives(titleText, [
            [
              vTooltip,
              { value: String(titleId), class: 'max-w-[500px]!', autoHide: false },
              '',
              { bottom: true },
            ],
          ])
        : titleText;

    return h('div', { class: 'w-full flex justify-between items-center' }, [
      h('div', { class: 'flex items-center gap-2' }, [
        titleNode,
        collapseConfig.enable &&
          h(ToggleButton, {
            size: 'small',
            onLabel: '风琴模式',
            offLabel: '风琴模式',
            modelValue: entry.fieldSetCollapsable,
            'onUpdate:modelValue': (val: boolean) => {
              entry.fieldSetCollapsable = val;
            },
            icon: () =>
              h(NeuralIcon, { name: entry.fieldSetCollapsable ? 'ListCollapse' : 'List' }),
          }),
      ]),
      // 独立窗口模式下删除确认弹窗会落在主窗口，故隐藏删除按钮
      deleteConfig.enable &&
        !windowMode &&
        h(Button, {
          severity: 'danger',
          variant: 'outlined',
          size: 'small',
          label: deleteConfig.label || '删除',
          onClick: (event) => {
            // 消息中的 {{path}} 占位符替换为节点完整数据中的对应值
            // 例如：'确认删除【{{props.boxModel.width}}】吗？' → '确认删除【100】吗？'
            const message = getPlaceholderValue(entry.nodeFullData, deleteConfig.message);
            neuralConfirm({
              target: event.currentTarget as HTMLElement,
              message,
              type: 'delete',
              confirm: async () => {
                // 执行删除回调
                await options.store?.onDelete?.(entry.key);
                // 关闭弹窗
                closeEntry(entry, false);
              },
            });
          },
        }),
    ]);
  }

  /** 表单节点；覆盖层挂载目标由 Form 内部通过 useOverlayAppendTo 注入 */
  function createFormVNode(
    entry: ModalEntry,
    formConfigMerge: FormOptions & Record<string, any>
  ): VNode {
    return h(formConfigMerge.connectedComponent || NeuralForm, {
      // key 带上节点 id：切换节点/页面时重建表单实例，避免 PrimeVue Form 字段状态沿用上一个节点的旧值
      key: `form-${entry.key}-${(entry.nodeFullData as { id?: string })?.id ?? ''}`,
      data: entry.nodeProps,
      ...formConfigMerge,
      fieldSetCollapsable: entry.fieldSetCollapsable, // 非手风琴模式，全部可独立展开/折叠
      onSubmit: async (data: Record<string, any>) => {
        console.log('NeuralForm.onSubmit', data);
        if (formConfigMerge.autoComplete) {
          // 自动完成模式下，直接更新节点props数据
          Object.assign(entry.nodeProps, data);
        } else {
          // 非自动模式下，调用回调函数处理提交数据
          await formConfigMerge?.onSubmit?.(data, entry.key);
        }
        closeEntry(entry, false);
      },
      onClose: () => {
        closeEntry(entry, false);
      },
    });
  }

  // 渲染单个弹窗实例
  function renderModal(entry: ModalEntry): VNode | null {
    const [nodeKey, schemaName] = entry.key.split('.');
    const { formConfig, modalConfig } = options.formMaps[nodeKey];

    if (!modalConfig) {
      console.error('缺少弹窗载体配置【modalConfig】');
      return null;
    }

    if (!formConfig) {
      console.error('缺少表单配置【formConfig】');
      return null;
    }

    // 已由 entry.carrier 决定载体，剔除窗口专属配置避免透传到 Dialog/Drawer
    const modalConfigMerged = merge({}, modalConfig, entry.selfModalConfig) as Record<string, any>;
    delete modalConfigMerged.component;
    delete modalConfigMerged.window;
    delete modalConfigMerged.windowFallback;
    let restModalConfig: Record<string, any> = modalConfigMerged;

    // 合并表单配置
    const formConfigMerge = getFormConfig(formConfig, entry.selfFormConfig, schemaName);

    if (schemaName) {
      const schemaModalConfig = getSchemaModalConfig(formConfig, schemaName);
      restModalConfig = merge({}, restModalConfig, schemaModalConfig);
    }

    // 独立窗口模式
    if (entry.carrier === 'window') {
      const session = windowSessions.get(entry.id);
      if (!entry.windowReady || !session || session.closed) return null;

      const headerNode = createHeaderVNode(entry, restModalConfig, formConfig, schemaName, true);
      const formNode = createFormVNode(entry, formConfigMerge as FormOptions);

      // 面板内容 + DragOverlay 一起 Teleport 到 PiP document
      // DragOverlay 在 PiP 里接收 feedback.overlay（因为 source.element.ownerDocument === PiP doc）
      return h(
        Teleport,
        { to: session.hostEl, key: `window-${entry.id}` },
        h(
          OverlayTargetProvider,
          { target: session.overlayRootEl },
          {
            default: () => [
              h('div', { class: 'flex flex-col h-full' }, [
                h(
                  'div',
                  {
                    class:
                      'flex items-center justify-between px-3 py-2 border-b border-gray-200 dark:border-gray-700',
                  },
                  [headerNode]
                ),
                h('div', { class: 'flex-1 overflow-auto p-3' }, [formNode]),
              ]),
              // DragOverlay 自身已根据 ownerDocument 自动判定 disabled，
              // 主窗口里那份 DragOverlay 此时会因为 source 在 PiP doc 而自动 disabled
              h(DragOverlay, { key: `window-drag-overlay-${entry.id}` }),
            ],
          }
        )
      );
    }

    const carrier = entry.carrier === 'drawer' ? 'drawer' : 'dialog';
    const headerNode = createHeaderVNode(entry, restModalConfig, formConfig, schemaName, false);

    return h(
      carrier === 'drawer' ? Drawer : Dialog,
      {
        key: entry.id, // 稳定 key，避免弹窗列表重渲染时 Dialog/Drawer 被销毁重建
        ...defaultModalConfig[carrier],
        ...restModalConfig,
        visible: entry.visible,
        'onUpdate:visible': (visible: boolean) => {
          closeEntry(entry, visible);
        },
        onShow: () => {
          options?.onShow?.(entry.key);
        },
        onHide: () => {
          options?.onHide?.(entry.key);
        },
        // hide 在 leave 动画开始时就触发，必须等 after-hide（动画结束）再移除实例，
        // 否则 Dialog 被立即卸载，关闭动画丢失
        onAfterHide: () => {
          removeEntry(entry);
        },
      },
      {
        default: () => createFormVNode(entry, formConfigMerge as FormOptions),
        header: () => headerNode,
      }
    );
  }

  // 弹窗列表容器：组件引用保持稳定，内部渲染函数依赖响应式 modalEntries，
  // 弹窗增删或 visible 变化时按需重渲染，避免 h() 产出的静态 VNode 固化状态
  const ModalList = defineComponent({
    name: 'NeuralModalList',
    setup: () => () => modalEntries.value.map((entry) => renderModal(entry)),
  });

  // 无弹窗时返回 null，模板中 <component :is="ModalEl" /> 不渲染任何内容
  const ModalEl = computed<Component | null>(() => (modalEntries.value.length ? ModalList : null));

  /**
   * 节点配置弹窗打开方法
   * 相同 key 复用已有实例（更新数据并重新显示），不同 key 新建实例并存
   */
  function openModal({ key, props, nodeData, modalConfig, formConfig }: OpenModalOptions) {
    const existing = modalEntries.value.find((item) => item.key === key);
    if (existing) {
      existing.nodeProps = props || {};
      existing.nodeFullData = nodeData || {};
      existing.selfModalConfig = modalConfig || {};
      existing.selfFormConfig = formConfig || {};
      existing.visible = true;
      // 已打开的独立窗口：聚焦即可，不重复创建
      const session = windowSessions.get(existing.id);
      if (existing.carrier === 'window' && session && !session.closed) {
        session.win?.focus?.();
      }
      return;
    }

    const [nodeKey] = key.split('.');
    const mergedConfig = resolveModalConfig(nodeKey, modalConfig || {});
    const wantWindow = mergedConfig.component === 'window';

    modalEntries.value.push({
      id: ++modalSeq,
      key,
      visible: true,
      nodeProps: props || {},
      nodeFullData: nodeData || {},
      selfModalConfig: modalConfig || {},
      selfFormConfig: formConfig || {},
      fieldSetCollapsable: true,
      carrier: wantWindow ? 'window' : mergedConfig.component === 'drawer' ? 'drawer' : 'dialog',
      windowReady: false,
      windowFailed: false,
    });

    // 取代理对象再变更，确保响应式更新
    const entry = modalEntries.value[modalEntries.value.length - 1];

    if (wantWindow) {
      // 同步发起创建，保留用户手势（PiP requestWindow / window.open 均要求手势）
      openWindowCarrier(entry, mergedConfig);
    }
  }

  return {
    openModal,
    ModalEl,
  };
}

export type OpenModal = ({ key, props, nodeData, modalConfig }: OpenModalOptions) => void;
