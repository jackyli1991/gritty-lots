import type { FormItemProps } from '@neural/components/form';
import type { TableColumnType } from '@neural/types/table';

// 动态导入所有register.ts文件
const registerFiles = import.meta.glob('./**.ts', { eager: true });

/** 各列类型新增列时的默认值（对应配置表单项的初始值） */
const COLUMN_DEFAULTS = new Map<TableColumnType, Record<string, unknown>>();

/** 各列类型通过 registerTableColumn 追加的配置表单项 */
const COLUMN_FORM_SCHEMA = new Map<TableColumnType, FormItemProps[]>();

/** 注册某列类型追加的配置表单项 */
export function registerColumnFormSchema(type: TableColumnType, schema: FormItemProps[]): void {
  COLUMN_FORM_SCHEMA.set(type, [...schema]);
}

/** 注册某列类型新增列时的默认值 */
export function registerColumnDefaults(type: TableColumnType, defaults: Record<string, unknown>) {
  COLUMN_DEFAULTS.set(type, { ...defaults });
}

// 注册所有列类型配置表单项和默认值
for (const file of Object.keys(registerFiles)) {
  const type = file.replace('./', '').replace('.ts', '') as TableColumnType;
  const config: any = await registerFiles[file];
  registerColumnFormSchema(type, config.formSchema as FormItemProps[]);
  registerColumnDefaults(type, config.defaultValue as Record<string, unknown>);
}

export { COLUMN_DEFAULTS, COLUMN_FORM_SCHEMA };
