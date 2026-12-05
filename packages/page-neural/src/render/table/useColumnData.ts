import {
  resolveFieldOriginData,
  resolveFieldPrefix,
  resolveFieldSuffix,
} from '@neural/render/utils/table';
import { resolveField } from '@neural/shared/utils';
import type { TableColumn } from '@neural/types/table';
import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue';

/**
 * 从数据行解析出列绑定字段的原始值
 * @param row 当前行数据（响应式）
 * @param column 列配置（响应式）
 * @returns
 *  field: 列绑定字段
 *  fieldData: 列绑定字段的原始值
 *  prefix: 列前缀
 *  suffix: 列后缀
 */
export function useColumnData(
  row: MaybeRefOrGetter<Record<string, any>>,
  column: MaybeRefOrGetter<TableColumn>
): {
  field: ComputedRef<string | undefined>;
  fieldData: ComputedRef<any>;
  prefix: ComputedRef<string>;
  suffix: ComputedRef<string>;
} {
  return {
    field: computed(() => resolveField(toValue(column).field)),
    fieldData: computed(() => resolveFieldOriginData(toValue(row), toValue(column).field)),
    prefix: computed(() => resolveFieldPrefix(toValue(column).field)),
    suffix: computed(() => resolveFieldSuffix(toValue(column).field)),
  };
}
