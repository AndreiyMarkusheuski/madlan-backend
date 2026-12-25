import { normalizeListing } from '../helpers/normalize-listing.js';
import {
  selectUniqueEntities,
  collectRowErrors,
} from '../helpers/deduplicate.js';
import { ERROR_CODES } from '../errors/error-codes.js';
import type { Listing } from '../schemas/listing.js';
import {
  listingHeaders,
  type ListingCsvRow,
} from '../schemas/csv.js';

import { parseCsv } from '../helpers/csv.js';

export type ListingInsert = Listing;

export type InsertListings = (
  listings: ListingInsert[],
) => Promise<number>;

export async function importListings(
  file: Buffer,
  insert: InsertListings,
) {
  let rows: ListingCsvRow[];

  try {
    rows = parseCsv(file, listingHeaders);
  } catch {
    return { error: ERROR_CODES.INVALID_CSV } as const;
  }

  if (!rows.length) {
    return { error: ERROR_CODES.EMPTY_CSV } as const;
  }

  const normalized = rows.map(normalizeListing);

  const {
    entities: listings,
    conflicts,
    duplicateRows,
  } = selectUniqueEntities(normalized);

  const errors = collectRowErrors(
    normalized,
    conflicts,
    'conflictingListingId',
  );

  const inserted = listings.length
    ? await insert(listings)
    : 0;

  return {
    rawRows: rows.length,
    duplicateRows,
    excludedRows: errors.length,
    inserted,
    existing: listings.length - inserted,
    errors,
  };
}