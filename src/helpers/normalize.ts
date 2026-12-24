import { parseCsv } from './csv.js';
import { normalizeRow } from './row.js';
import type { NormalizedRow } from './row.js';
import type { Deal } from '../schemas/deal.js';
import type { NormalizedDataset } from './types.js';

export function normalize(input: Buffer): NormalizedDataset {
  const rows = parseCsv(input).map(normalizeRow);
  const selection = selectUniqueDeals(rows);
  return { deals: selection.deals, report: buildReport(rows, selection) };
}

function selectUniqueDeals(rows: NormalizedRow[]) {
  const groups = new Map<string, number[]>();
  rows.forEach((row, index) => {
    if (!row.id) return;
    const group = groups.get(row.id) ?? [];
    group.push(index);
    groups.set(row.id, group);
  });
  const conflicts = new Set<number>();
  const deals: Deal[] = [];
  let duplicateRows = 0;
  let conflictingIds = 0;
  for (const group of groups.values()) {
    if (new Set(group.map((index) => rows[index].signature)).size > 1) {
      conflictingIds++;
      for (const index of group) conflicts.add(index);
    } else {
      const deal = rows[group[0]].deal;
      if (deal) {
        deals.push(deal);
        duplicateRows += group.length - 1;
      }
    }
  }
  return { deals, conflicts, uniqueIds: groups.size, duplicateRows, conflictingIds };
}

function buildReport(rows: NormalizedRow[], selection: ReturnType<typeof selectUniqueDeals>) {
  const { conflicts, uniqueIds, duplicateRows, conflictingIds } = selection;
  const errors = rows.flatMap((row, index) => {
    const reasons = conflicts.has(index) ? [...row.reasons, 'conflictingDealId'] : row.reasons;
    return reasons.length ? [{ row: index + 2, reasons }] : [];
  });
  return {
    rawRows: rows.length,
    uniqueIds,
    duplicateRows,
    conflictingIds,
    invalidRows: rows.filter((row) => row.reasons.length > 0).length,
    excludedRows: errors.length,
    pricePerSqmDiscrepancies: rows.filter((row) => row.pricePerSqmDiscrepancy).length,
    errors,
  };
}
