import { nodeTypes } from '@neural/data/const';
import {
  resolveFieldOriginData,
  resolveFieldPrefix,
  resolveFieldSuffix,
} from '@neural/render/utils/table';
import { resolveField } from '@neural/shared/utils';
import type { EnumOption } from '@neural/types';
import type { Field } from '@neural/types/table';

/**
 * 查找匹配的枚举项
 * 数组形式按 value 严格匹配；[{ label: string, value: unknown; }]   -> { label: string, value: unknown; }
 * 数组项为字符串时按索引匹配 value；['a', 'b', 'c']  -> 'a'
 * 对象形式以 value 为键查找，返回对应的字符串或对象 { value: 'a', value1: { label: 'b' } }  -> 'a' 或 { label: 'b' }
 */
function findEnumEntry(data: unknown, value: unknown): EnumOption | string | undefined {
  if (Array.isArray(data)) {
    const matched = data.find(
      (item): item is EnumOption =>
        !!item && typeof item === 'object' && (item as EnumOption).value === value
    );
    if (matched) return matched;

    // 字符串数组：以数组索引作为 value 匹配
    if (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) {
      const index = Number(value);
      if (Number.isInteger(index) && index >= 0 && index < data.length) {
        const item = data[index];
        if (typeof item === 'string') return item;
      }
    }
    return undefined;
  }
  if (data && typeof data === 'object') {
    return (data as Record<string, unknown>)[String(value)] as EnumOption | string | undefined;
  }
  return undefined;
}

/**
 * 从枚举数据中按 value 匹配提取 label
 * @param data 枚举数据（label/value 数组，或以 value 为键的对象；对象值为字符串时作为 label，为对象时取其 label 属性）
 * @param value 待匹配的值
 * @returns 匹配项的 label；未匹配时返回 undefined
 */
export function getEnumLabel(data: unknown, value: unknown): string | undefined {
  const option = findEnumEntry(data, value);
  if (typeof option === 'string') return option;
  return option?.label;
}

/**
 * 从枚举数据中按 value 匹配提取属性
 * @param data 枚举数据（label/value 数组，或以 value 为键的对象）
 * @param value 待匹配的值
 * @returns 匹配项除 label/value 外的属性（对象值为字符串时返回空对象）；未匹配时返回 undefined
 */
export function getEnumProps(data: unknown, value: unknown): Record<string, unknown> | undefined {
  const option = findEnumEntry(data, value);
  if (option == null) return undefined;
  if (typeof option === 'string') return {};
  // 排除label 和 value 属性
  const restProps = { ...option };
  delete (restProps as { label?: unknown }).label;
  delete restProps.value;
  return restProps;
}

/**
 * 从节点ID中提取节点类型
 * @param id 节点ID
 * @returns 节点类型（详见 nodeTypes 定义的类型）；未匹配时返回 undefined
 */
export function getNodeTypeById(id: string): keyof typeof nodeTypes | undefined {
  const nodeType: keyof typeof nodeTypes = id.split('-')[0] as keyof typeof nodeTypes;
  // 判断nodeType 是否在nodeTypes中
  if (!nodeTypes[nodeType]) {
    console.warn('[Neural] 节点ID:', `节点类型 ${nodeType} 未定义`);
    return undefined;
  }
  return nodeType;
}

/**
 * 解析数据对象按绑定字段展示所需的信息（直接返回普通值，在回调中取数用）
 * @param data 数据对象
 * @param fieldArr 绑定字段（字符串或字段数组）
 * @returns
 *  field: 绑定字段
 *  fieldData: 绑定字段的原始值
 *  prefix: 字段前缀
 *  suffix: 字段后缀
 *  fullData: 绑定字段的原始值，包含前缀和后缀
 */
export function getFieldData(
  data?: Record<string, any> | undefined,
  fieldArr?: Field[]
): {
  field: string | undefined;
  fieldData: any;
  prefix: string;
  suffix: string;
  fullData: string;
} {
  console.log('getFieldData', data, fieldArr);
  if (data == null || fieldArr == null)
    return {
      field: undefined,
      fieldData: undefined,
      prefix: '',
      suffix: '',
      fullData: '',
    };
  const field = resolveField(fieldArr);
  const fieldData = resolveFieldOriginData(data, fieldArr);
  const prefix = resolveFieldPrefix(fieldArr);
  const suffix = resolveFieldSuffix(fieldArr);
  const fullData = `${prefix}${fieldData}${suffix}`;
  return {
    field,
    fieldData,
    prefix,
    suffix,
    fullData,
  };
}
