import { SOURCES } from './dictionaries.js';
import { parseDealDate } from './date.js';
import { parseNumber, parsePrice } from './fields.js';
import { normalizeProperty } from './normalize-property.js';

import { dealSchema, type Deal } from '../schemas/deal.js';
import { dealHeaders, type DealCsvRow } from '../schemas/csv.js';
import type { NormalizedEntity } from '../types/normalize.js';

import { clean, optional } from '../utils/text.js';
import { createRowSignature } from '../helpers/csv.js';
import { getValidationReasons } from '../utils/validation.js';

const PRICE_PER_SQM_TOLERANCE_NIS = 1;

export interface NormalizedDeal extends NormalizedEntity<Deal> {
  pricePerSqmDiscrepancy: boolean;
}

function hasPricePerSqmDiscrepancy(
  row: DealCsvRow,
): boolean {
  const price = parsePrice(row.price_nis);
  const area = parseNumber(row.size_sqm);
  const supplied = parseNumber(row.price_per_sqm);

  return (
    price !== null &&
    area !== null &&
    area > 0 &&
    supplied !== null &&
    Math.abs(supplied - price / area) >
      PRICE_PER_SQM_TOLERANCE_NIS
  );
}

export function normalizeDeal(
  row: DealCsvRow,
): NormalizedDeal {
  const id = clean(row.deal_id);
  const dealDate = parseDealDate(row.deal_date);
  const source = optional(row.source);

  const { property, reasons: propertyReasons } =
    normalizeProperty(row);

  const reasons: string[] = [];

  if (!id) reasons.push('deal_id');

  reasons.push(...propertyReasons);

  if (!dealDate) reasons.push('deal_date');

  let entity: Deal | null = null;

  if (property && dealDate && !reasons.length) {
    const result = dealSchema.safeParse({
      ...property,
      ...dealDate,
      dealId: id,
      source: source && SOURCES.has(source) ? source : null,
    });

    if (result.success) {
      entity = result.data;
    } else {
      reasons.push(...getValidationReasons(result.error));
    }
  }

  return {
    id,
    entity,
    reasons,
    signature: createRowSignature(row, dealHeaders),
    pricePerSqmDiscrepancy: hasPricePerSqmDiscrepancy(row),
  };
}