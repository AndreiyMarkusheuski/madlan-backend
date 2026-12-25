import { RANKING_CONFIG } from '../config/ranking.js';

import type {
  Listing,
  HistoricalDeal,
  RankedListing,
  RankingOptions,
} from '../types/listing-ranking.js';

import { compareListing } from './listing-comparison.js';
import { calculatePreferenceScore } from './listing-preferences.js';

const {
  weights,
  priorityMultipliers,
  score: scoreRange,
} = RANKING_CONFIG;

function resolveWeights(
  options: RankingOptions,
  hasPreferences: boolean,
) {
  const { priorities } = options;

  const price =
    weights.price *
    priorityMultipliers[priorities?.price ?? 'medium'];

  const comparison =
    weights.comparison *
    priorityMultipliers[priorities?.marketDiscount ?? 'medium'];

  const preferences = hasPreferences
    ? weights.preferences *
      priorityMultipliers[priorities?.amenities ?? 'medium']
    : 0;

  const total = price + comparison + preferences;

  return {
    price: price / total,
    comparison: comparison / total,
    preferences: preferences / total,
  };
}

export function rankListings<T extends Listing>(
  listings: readonly T[],
  deals: readonly HistoricalDeal[],
  options: RankingOptions = {},
): RankedListing<T>[] {
  const eligible = listings.filter(
    (listing) => listing.priceNis > 0,
  );

  if (!eligible.length) {
    return [];
  }

  const lowestPrice = eligible.reduce(
    (lowest, listing) =>
      Math.min(lowest, listing.priceNis),
    Infinity,
  );

  const hasPreferences = Object.values(
    options.preferences ?? {},
  ).some((value) => value !== undefined);

  const rankingWeights = resolveWeights(
    options,
    hasPreferences,
  );

  return eligible
    .map((listing) => {
      const {
        comparisonScore,
        ...comparison
      } = compareListing(listing, deals);

      const priceScore =
        scoreRange.max * lowestPrice / listing.priceNis;

      const preferenceScore = calculatePreferenceScore(
        listing,
        options.preferences,
      );

      const score =
        rankingWeights.price * priceScore +
        rankingWeights.comparison * comparisonScore +
        rankingWeights.preferences * (preferenceScore ?? 0);

      return {
        ...listing,
        priceScore,
        comparisonScore,

        ...(preferenceScore !== undefined
          ? { preferenceScore }
          : {}),

        score,
        comparison,
      };
    })
    .sort((a, b) => {
      const scoreDifference = b.score - a.score;

      if (scoreDifference !== 0) {
        return scoreDifference;
      }

      if (a.listingId < b.listingId) return -1;
      if (a.listingId > b.listingId) return 1;

      return 0;
    });
}

export type {
  Listing,
  HistoricalDeal,
} from '../types/listing-ranking.js';