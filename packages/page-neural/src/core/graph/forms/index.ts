import type { FormOptions, ModalOptions } from '@neural/types';
import type { DefineComponent } from 'vue';

const forms = import.meta.glob<{
  default: DefineComponent;
  createModel: () => Record<string, any>;
}>('./*.ts', { eager: true });

interface FormMap {
  formConfig: FormOptions;
  modalConfig: ModalOptions;
}

// 表单映射
const formMaps = {} as Record<string, FormMap>;

// 创建表单模型函数映射
const createActionModelFunc = {} as Record<string, () => Record<string, any>>;

for (const key of Object.keys(forms)) {
  const name = key.split('/').pop()!.split('.')[0];
  formMaps[name] = forms[key].default as unknown as FormMap;
  createActionModelFunc[name] = forms[key].createModel as unknown as () => Record<string, any>;
}

export { formMaps, createActionModelFunc };
