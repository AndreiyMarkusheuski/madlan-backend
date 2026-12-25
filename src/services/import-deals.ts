import type { Deal } from '../schemas/deal.js';

import { ERROR_CODES } from '../errors/error-codes.js';
import { normalizeDeals } from '../helpers/normalize-deals.js';

export type InsertDeals = (deals: Deal[]) => Promise<number>;

export async function importDeals(
  file: Buffer,
  insert: InsertDeals,
) {
  let parsed: ReturnType<typeof normalizeDeals>;

  try {
    parsed = normalizeDeals(file);
  } catch {
    return { error: ERROR_CODES.INVALID_CSV } as const;
  }

  const { deals, report } = parsed;

  if (!report.rawRows) {
    return { error: ERROR_CODES.EMPTY_CSV } as const;
  }

  const inserted = deals.length
    ? await insert(deals)
    : 0;

  return {
    ...report,
    inserted,
    existing: deals.length - inserted,
  };
}