import { normalizeDeal } from './normalize-deal.js';
import {
  selectUniqueEntities,
  collectRowErrors,
} from './deduplicate.js';

import { dealHeaders } from '../schemas/csv.js';
import { parseCsv } from '../helpers/csv.js';
import type { NormalizedDataset } from '../types/normalize.js';

export function normalizeDeals(
  input: Buffer,
): NormalizedDataset {
  const rows = parseCsv(input, dealHeaders).map(normalizeDeal);

  const {
    entities: deals,
    conflicts,
    uniqueIds,
    duplicateRows,
    conflictingIds,
  } = selectUniqueEntities(rows);

  const errors = collectRowErrors(
    rows,
    conflicts,
    'conflictingDealId',
  );

  return {
    deals,
    report: {
      rawRows: rows.length,
      uniqueIds,
      duplicateRows,
      conflictingIds,
      invalidRows: rows.filter(
        ({ reasons }) => reasons.length > 0,
      ).length,
      excludedRows: errors.length,
      pricePerSqmDiscrepancies: rows.filter(
        ({ pricePerSqmDiscrepancy }) =>
          pricePerSqmDiscrepancy,
      ).length,
      errors,
    },
  };
}