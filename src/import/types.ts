import type { Deal } from '../domain/deals.js';

export type Report = {
  rawRows: number;
  uniqueIds: number;
  duplicateRows: number;
  conflictingIds: number;
  invalidRows: number;
  excludedRows: number;
  pricePerSqmDiscrepancies: number;
  errors: { row: number; reasons: string[] }[];
};

export type NormalizedDataset = { deals: Deal[]; report: Report };
