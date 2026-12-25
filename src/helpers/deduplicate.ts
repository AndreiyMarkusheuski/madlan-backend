import type {
    NormalizedEntity,
    UniqueSelection,
    RowError,
  } from '../types/normalize.js';
  
  export function selectUniqueEntities<T>(
    rows: readonly NormalizedEntity<T>[],
  ): UniqueSelection<T> {
    const groups = new Map<string, number[]>();
    const conflicts = new Set<number>();
    const entities: T[] = [];
  
    let duplicateRows = 0;
    let conflictingIds = 0;
  
    rows.forEach(({ id }, index) => {
      if (!id) return;
  
      const group = groups.get(id);
  
      if (group) {
        group.push(index);
      } else {
        groups.set(id, [index]);
      }
    });
  
    for (const indexes of groups.values()) {
      const signatures = new Set(
        indexes.map((index) => rows[index].signature),
      );
  
      if (signatures.size > 1) {
        conflictingIds++;
  
        indexes.forEach((index) => conflicts.add(index));
  
        continue;
      }
  
      const validRows = indexes
        .map((index) => rows[index])
        .filter(
          ({ entity, reasons }) =>
            entity !== null && reasons.length === 0,
        );
  
      const entity = validRows[0]?.entity;
  
      if (entity == null) continue;
  
      entities.push(entity);
  
      duplicateRows += validRows.length - 1;
    }
  
    return {
      entities,
      conflicts,
      uniqueIds: groups.size,
      duplicateRows,
      conflictingIds,
    };
  }
  
  export function collectRowErrors<T>(
    rows: readonly NormalizedEntity<T>[],
    conflicts: ReadonlySet<number>,
    conflictReason: string,
  ): RowError[] {
    return rows.flatMap((row, index) => {
      const reasons = conflicts.has(index)
        ? [...row.reasons, conflictReason]
        : [...row.reasons];
  
      return reasons.length
        ? [{ row: index + 2, reasons }]
        : [];
    });
  }