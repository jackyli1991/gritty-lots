import { TABLE_COLUMN_META } from '@neural/data/table';
import type { TableColumnType, MultiFieldLayoutNode } from '@neural/types/table';

/**
 * 根据现有列类型，返回当前被阻塞的列类型集合（无法再添加）。
 * 覆盖两类规则：
 *   1. 单例规则：single === true 的类型，若已存在则无法再次添加
 *   2. 互斥规则：同一 mutex 组内若任意类型已存在，则组内所有类型均被阻塞
 */
export function getBlockedColumnTypes(
  existing: readonly TableColumnType[]
): ReadonlySet<TableColumnType> {
  const occupied = new Set(existing);
  const blocked = new Set<TableColumnType>();

  for (const meta of TABLE_COLUMN_META) {
    // 规则 1：单例已被占用
    if (meta.single && occupied.has(meta.type)) {
      blocked.add(meta.type);
    }
    // 规则 2：互斥组内任意成员已占用 → 组内全部类型阻塞
    if (meta.mutex) {
      const groupOccupied = TABLE_COLUMN_META.some(
        (m) => m.mutex === meta.mutex && occupied.has(m.type)
      );
      if (groupOccupied) {
        for (const m of TABLE_COLUMN_META) {
          if (m.mutex === meta.mutex) blocked.add(m.type);
        }
      }
    }
  }

  return blocked;
}

/** 基于 blocked 集合，判断某类型是否可用（用于按钮禁用 / Select optionDisabled） */
export function isColumnTypeBlocked(
  type: TableColumnType,
  existing: readonly TableColumnType[]
): boolean {
  return getBlockedColumnTypes(existing).has(type);
}

/** 创建多字段列空白叶子节点 */
export function createMultiFieldLeaf(): MultiFieldLayoutNode {
  return { direction: 'x', gap: 8, field: '', children: [] };
}

/** 创建多字段列默认布局：水平排列的两个叶子节点 */
export function createMultiFieldLayout(): MultiFieldLayoutNode {
  return {
    direction: 'x',
    gap: 8,
    field: '',
    children: [createMultiFieldLeaf(), createMultiFieldLeaf()],
  };
}
