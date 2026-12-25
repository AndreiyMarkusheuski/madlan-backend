import { normalizeProperty } from './normalize-property.js';

import { listingSchema, type Listing } from '../schemas/listing.js';
import { listingHeaders, type ListingCsvRow } from '../schemas/csv.js';
import type { NormalizedEntity } from '../types/normalize.js';

import { clean } from '../utils/text.js';
import { createRowSignature } from '../helpers/csv.js';
import { getValidationReasons } from '../utils/validation.js';

const MAX_LISTING_ID_LENGTH = 160;
const MAX_DESCRIPTION_LENGTH = 2000;

export function normalizeListing(
  row: ListingCsvRow,
): NormalizedEntity<Listing> {
  const id = clean(row.listing_id);
  const sourceDealId = clean(row.deal_id);
  const description = clean(row.description);

  const { property, reasons: propertyReasons } =
    normalizeProperty(row);

  const reasons = [...propertyReasons];

  if (!id || id.length > MAX_LISTING_ID_LENGTH) {
    reasons.push('listing_id');
  }

  if (!sourceDealId) {
    reasons.push('deal_id');
  }

  if (
    !description ||
    description.length > MAX_DESCRIPTION_LENGTH
  ) {
    reasons.push('description');
  }

  let entity: Listing | null = null;

  if (property && !reasons.length) {
    const result = listingSchema.safeParse({
      ...property,
      listingId: id,
      sourceDealId,
      description,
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
    signature: createRowSignature(row, listingHeaders),
  };
}