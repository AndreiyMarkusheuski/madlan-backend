import { RANKING_CONFIG } from '../config/ranking.js';

import type {
  Listing,
  HistoricalDeal,
  ComparableDeal,
  ComparisonResult,
} from '../types/listing-ranking.js';

import { median, clamp } from '../utils/math.js';

const {
  minComparableDeals,
  roomsTolerance,
  neutralScore,
} = RANKING_CONFIG.comparison;

function isComparableDeal(
  listing: Listing,
  deal: HistoricalDeal,
): deal is ComparableDeal {
  return (
    deal.dealId !== listing.sourceDealId &&
    deal.city === listing.city &&
    deal.propertyType === listing.propertyType &&
    Math.abs(deal.rooms - listing.rooms) <= roomsTolerance &&
    deal.priceNis > 0 &&
    deal.sizeSqm !== null &&
    deal.sizeSqm > 0
  );
}

function unavailableComparison(
  groupSize: number,
): ComparisonResult {
  return {
    level: 'unavailable',
    groupSize,
    medianPricePerSqmNis: null,
    fromDate: null,
    toDate: null,
    comparableDealIds: [],
    comparisonScore: neutralScore,
  };
}

export function compareListing(
  listing: Listing,
  deals: readonly HistoricalDeal[],
): ComparisonResult {
  const cityDeals = deals.filter(
    (deal): deal is ComparableDeal =>
      isComparableDeal(listing, deal),
  );

  const neighborhoodDeals = listing.neighborhood
    ? cityDeals.filter(
        (deal) => deal.neighborhood === listing.neighborhood,
      )
    : [];

  const hasNeighborhoodComparison =
    neighborhoodDeals.length >= minComparableDeals;

  const group = hasNeighborhoodComparison
    ? neighborhoodDeals
    : cityDeals;

  if (
    group.length < minComparableDeals ||
    listing.sizeSqm === null ||
    listing.sizeSqm <= 0
  ) {
    return unavailableComparison(group.length);
  }

  const medianPricePerSqmNis = median(
    group.map((deal) => deal.priceNis / deal.sizeSqm),
  );

  if (
    medianPricePerSqmNis === null ||
    medianPricePerSqmNis <= 0
  ) {
    return unavailableComparison(group.length);
  }

  const dates = group
    .map((deal) => deal.dealDate.toISOString().slice(0, 10))
    .sort();

  const listingPricePerSqm =
    listing.priceNis / listing.sizeSqm;

  const deviation =
    (listingPricePerSqm / medianPricePerSqmNis - 1) * 100;

  const comparisonScore = clamp(
    neutralScore - deviation,
    RANKING_CONFIG.score.min,
    RANKING_CONFIG.score.max,
  );

  return {
    level: hasNeighborhoodComparison
      ? 'neighborhood'
      : 'city',
    groupSize: group.length,
    medianPricePerSqmNis,
    fromDate: dates[0],
    toDate: dates[dates.length - 1],
    comparableDealIds: group
      .map((deal) => deal.dealId)
      .sort(),
    comparisonScore,
  };
}