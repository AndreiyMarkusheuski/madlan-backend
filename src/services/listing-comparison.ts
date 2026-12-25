import { RANKING_CONFIG } from '../config/ranking.js';

import type {
  Listing,
  HistoricalDeal,
  ComparableDeal,
  ComparisonResult,
  ComparisonUnavailableReason,
} from '../types/listing-ranking.js';

import { median, clamp } from '../utils/math.js';

function unavailable(
  reason: ComparisonUnavailableReason,
  groupSize = 0,
): ComparisonResult {
  return {
    level: 'unavailable',
    roomsTolerance: null,
    groupSize,
    medianPricePerSqmNis: null,
    fromDate: null,
    toDate: null,
    comparableDealIds: [],
    comparisonScore: null,
    unavailableReason: reason,
  };
}

function getComparableDeals(
  listing: Listing,
  deals: readonly HistoricalDeal[],
): ComparableDeal[] {
  return deals.filter(
    (deal): deal is ComparableDeal =>
      deal.dealId !== listing.sourceDealId &&
      deal.city === listing.city &&
      deal.propertyType === listing.propertyType &&
      deal.priceNis > 0 &&
      deal.sizeSqm !== null &&
      deal.sizeSqm > 0,
  );
}

export function compareListing(
  listing: Listing,
  deals: readonly HistoricalDeal[],
): ComparisonResult {
  const {
    minComparableDeals,
    neutralScore,
    levels,
  } = RANKING_CONFIG.comparison;

  const { min, max } = RANKING_CONFIG.score;

  if (
    listing.sizeSqm === null ||
    listing.sizeSqm <= 0 ||
    listing.priceNis <= 0
  ) {
    return unavailable('missing_listing_data');
  }

  const candidates = getComparableDeals(
    listing,
    deals,
  );

  let largestGroupSize = 0;

  for (const { level, roomsTolerance } of levels) {
    if (
      level === 'neighborhood' &&
      !listing.neighborhood
    ) {
      continue;
    }

    const group = candidates.filter((deal) => {
      if (
        level === 'neighborhood' &&
        deal.neighborhood !== listing.neighborhood
      ) {
        return false;
      }

      return (
        Math.abs(deal.rooms - listing.rooms) <=
        roomsTolerance
      );
    });

    largestGroupSize = Math.max(
      largestGroupSize,
      group.length,
    );

    if (group.length < minComparableDeals) {
      continue;
    }

    const medianPricePerSqmNis = median(
      group.map(
        (deal) => deal.priceNis / deal.sizeSqm,
      ),
    );

    if (
      medianPricePerSqmNis === null ||
      medianPricePerSqmNis === undefined ||
      medianPricePerSqmNis <= 0
    ) {
      continue;
    }

    const dates = group
      .map((deal) =>
        deal.dealDate.toISOString().slice(0, 10),
      )
      .sort();

    const listingPricePerSqm =
      listing.priceNis / listing.sizeSqm;

    const deviation =
      (
        listingPricePerSqm /
          medianPricePerSqmNis -
        1
      ) * 100;

    return {
      level,
      roomsTolerance,
      groupSize: group.length,
      medianPricePerSqmNis,
      fromDate: dates[0],
      toDate: dates[dates.length - 1],
      comparableDealIds: group
        .map((deal) => deal.dealId)
        .sort(),
      comparisonScore: clamp(
        neutralScore - deviation,
        min,
        max,
      ),
      unavailableReason: null,
    };
  }

  return unavailable(
    'insufficient_deals',
    largestGroupSize,
  );
}