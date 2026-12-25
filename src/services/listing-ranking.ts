import { RANKING_CONFIG } from '../config/ranking.js';

import type {
  Listing,
  HistoricalDeal,
  RankedListing,
  RankingOptions,
  ComparisonResult,
} from '../types/listing-ranking.js';

import { clamp, median } from '../utils/math.js';
import { compareListing } from './listing-comparison.js';

function getGroupKey(listing: Listing): string {
  return JSON.stringify([
    listing.city,
    listing.propertyType,
  ]);
}

function calculateGroupMedians(
  listings: readonly Listing[],
): Map<string, number | null> {
  const groups = new Map<string, number[]>();

  for (const listing of listings) {
    const key = getGroupKey(listing);
    const prices = groups.get(key) ?? [];

    prices.push(listing.priceNis);
    groups.set(key, prices);
  }

  const medians = new Map<string, number | null>();

  for (const [key, prices] of groups) {
    medians.set(
      key,
      prices.length >= 2 ? median(prices) : null,
    );
  }

  return medians;
}

function rankWithComparison<T extends Listing>(
  listings: readonly T[],
  getComparison: (listing: T) => ComparisonResult,
  options: RankingOptions,
): RankedListing<T>[] {
  const eligible = listings.filter(
    (listing) => listing.priceNis > 0,
  );

  const medians = calculateGroupMedians(eligible);

  const { weights, score: limits } = RANKING_CONFIG;

  return eligible
    .map((listing): RankedListing<T> => {
      const groupMedian =
        medians.get(getGroupKey(listing)) ?? null;

      const priceScore =
        groupMedian === null
          ? null
          : clamp(
              50 - 100 * (
                listing.priceNis / groupMedian - 1
              ),
              limits.min,
              limits.max,
            );

      const {
        comparisonScore,
        ...comparison
      } = getComparison(listing);

      let score: number | null;
      let scoreBasis: RankedListing['scoreBasis'];

      if (
        options.hasActiveFilters !== false &&
        priceScore !== null &&
        comparisonScore !== null
      ) {
        score =
          weights.price * priceScore +
          weights.comparison * comparisonScore;

        scoreBasis = 'combined';
      } else if (comparisonScore !== null) {
        if (comparison.level === 'unavailable') {
          throw new Error(
            'Invalid benchmark score and level',
          );
        }

        score = comparisonScore;
        scoreBasis = comparison.level;
      } else if (priceScore !== null) {
        score = priceScore;
        scoreBasis = 'price';
      } else {
        score = null;
        scoreBasis = 'unavailable';
      }

      return {
        ...listing,
        priceScore,
        comparisonScore,
        comparison,
        score,
        scoreBasis,
      };
    })
    .sort((a, b) => {
      if (a.score === null && b.score !== null) {
        return 1;
      }

      if (a.score !== null && b.score === null) {
        return -1;
      }

      if (
        a.score !== null &&
        b.score !== null &&
        a.score !== b.score
      ) {
        return b.score - a.score;
      }

      return a.listingId < b.listingId
        ? -1
        : a.listingId > b.listingId
          ? 1
          : 0;
    });
}

export function rankListings<T extends Listing>(
  listings: readonly T[],
  deals: readonly HistoricalDeal[],
  options: RankingOptions = {},
): RankedListing<T>[] {
  return rankWithComparison(
    listings,
    (listing) => compareListing(listing, deals),
    options,
  );
}

export function rankListingsWithBenchmarks<
  T extends Listing,
>(
  listings: readonly T[],
  benchmarksByListingId: ReadonlyMap<
    string,
    ComparisonResult
  >,
  options: RankingOptions = {},
): RankedListing<T>[] {
  return rankWithComparison(
    listings,
    (listing) => {
      const benchmark = benchmarksByListingId.get(
        listing.listingId,
      );

      if (!benchmark) {
        throw new Error(
          'Missing stored benchmark for listing',
        );
      }

      return benchmark;
    },
    options,
  );
}

export type {
  Listing,
  HistoricalDeal,
} from '../types/listing-ranking.js';