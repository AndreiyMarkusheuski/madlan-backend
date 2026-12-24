import type { Deal } from '../domain/deals.js';
import { normalize } from '../import/normalize.js';

export type InsertDeals = (deals: Deal[]) => Promise<number>;

export async function importDeals(file: Buffer, insert: InsertDeals) {
  let parsed;
  try {
    parsed = normalize(file);
  } catch {
    return { error: 'invalid_csv' } as const;
  }
  const { deals, report } = parsed;
  if (!report.rawRows) return { error: 'empty_csv' } as const;
  const inserted = deals.length ? await insert(deals) : 0;
  return { ...report, inserted, existing: deals.length - inserted };
}
