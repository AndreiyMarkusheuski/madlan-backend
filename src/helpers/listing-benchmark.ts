import type {
  ListingRecord,
} from '../repositories/listing.js';

import type {
  Listing,
  ComparisonResult,
  ComparisonUnavailableReason,
} from '../types/listing-ranking.js';

interface ListingWithBenchmark {
  listing: Listing;
  benchmark: ComparisonResult;
}

export function toListingWithBenchmark(
  record: ListingRecord,
): ListingWithBenchmark {
  const {
    comparisonLevel,
    comparisonRoomsTolerance,
    comparisonScore,
    medianPricePerSqmNis,
    comparableDealsCount,
    comparisonFromDate,
    comparisonToDate,
    comparableDealIds,
    comparisonUnavailableReason,
    ...listing
  } = record;

  if (comparisonScore !== null) {
    if (
      comparisonLevel !== 'neighborhood' &&
      comparisonLevel !== 'city'
    ) {
      throw new Error(
        'Invalid stored benchmark level',
      );
    }

    if (
      comparisonRoomsTolerance !== 0.5 &&
      comparisonRoomsTolerance !== 1
    ) {
      throw new Error(
        'Invalid stored benchmark rooms tolerance',
      );
    }

    if (comparisonUnavailableReason !== null) {
      throw new Error(
        'Unexpected stored benchmark unavailable reason',
      );
    }

    return {
      listing,
      benchmark: {
        level: comparisonLevel,
        roomsTolerance: comparisonRoomsTolerance,
        comparisonScore,
        groupSize: comparableDealsCount,
        medianPricePerSqmNis,
        fromDate: comparisonFromDate
          ?.toISOString().slice(0, 10) ?? null,
        toDate: comparisonToDate
          ?.toISOString().slice(0, 10) ?? null,
        comparableDealIds,
        unavailableReason: null,
      },
    };
  }

  if (
    comparisonLevel !== 'unavailable' ||
    comparisonRoomsTolerance !== null
  ) {
    throw new Error(
      'Invalid stored unavailable benchmark',
    );
  }

  const unavailableReason: ComparisonUnavailableReason =
    listing.sizeSqm === null ||
    listing.sizeSqm <= 0 ||
    listing.priceNis <= 0
      ? 'missing_listing_data'
      : 'insufficient_deals';

  if (
    comparisonUnavailableReason !== null &&
    comparisonUnavailableReason !== unavailableReason
  ) {
    throw new Error(
      'Invalid stored benchmark unavailable reason',
    );
  }

  return {
    listing,
    benchmark: {
      level: 'unavailable',
      roomsTolerance: null,
      comparisonScore: null,
      groupSize: comparableDealsCount,
      medianPricePerSqmNis: null,
      fromDate: null,
      toDate: null,
      comparableDealIds: [],
      unavailableReason,
    },
  };
}