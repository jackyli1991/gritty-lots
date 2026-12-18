import type { EnumOption } from '@neural/types';
import type { Field } from '@neural/types/table';
import { isString } from 'lodash-es';

import { getObjectValueByPath } from './object';

export * from './object';

/** 解析 JSON，空值或非法 JSON 返回 null */
export function parseJson(json?: string): unknown {
  if (!json?.trim()) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** 按 responseField 从数据中提取指定字段；未配置或数据非对象时返回原数据 */
export function pickByResponseField(data: unknown, responseField?: string): unknown {
  if (!responseField || !data || typeof data !== 'object') return data;
  return getObjectValueByPath(data as Record<string, unknown>, responseField, data);
}

// 从配置中解析出有效字段
export function resolveField(fieldArray: Field[] | string): string | undefined {
  if (!fieldArray) return undefined;
  return isString(fieldArray) ? fieldArray : fieldArray.find((item) => isString(item));
}

/** 从 raw 按路径取额外字段（如 total），支持 a.b 形式 */
export function getExtraFromRaw(raw: unknown, field: string): any {
  if (!field || !raw || typeof raw !== 'object') return null;
  return getObjectValueByPath(raw as Record<string, unknown>, field);
}

/**
 * 将 [{ label: '', value: '' }]、['a', { label: 'b', value: 1 }, 'c']、{ value: 'label' }、{ value: { label: 'a' }} 四种格式的数据统一转换成 [{ label: '', value: '' }] 格式数组
 * 对象值为字符串时作为 label，为对象时取其 label 属性
 * 数组项为字符串时取索引作为 value，为对象时取其 value 属性，value属性不存在时再取索引作为value
 * @param data 枚举数据
 * @returns 转换后的数组
 */
export function normalizeEnumOptions(data: unknown): EnumOption[] {
  if (data == null) return [];

  // 数组：字符串项以索引为 value；对象项优先取 value，缺失时回退到索引
  if (Array.isArray(data)) {
    return data.map((item, index) => {
      if (item && typeof item === 'object') {
        const record = item as Record<string, unknown>;
        return {
          label: String(record.label ?? record.value ?? index),
          value: 'value' in record ? record.value : index,
        };
      }
      return { label: item == null ? '' : String(item), value: index };
    });
  }

  // 对象映射：key 作为 value；字符串值作为 label，对象值取其 label 属性
  if (typeof data === 'object') {
    return Object.entries(data as Record<string, unknown>).map(([key, item]) => {
      if (item && typeof item === 'object') {
        return {
          label: String((item as Record<string, unknown>).label ?? key),
          value: key,
        };
      }
      return { label: item == null ? key : String(item), value: key };
    });
  }

  return [];
}
