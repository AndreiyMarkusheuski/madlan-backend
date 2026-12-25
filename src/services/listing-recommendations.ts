import { RECOMMENDATION_CONFIG } from '../config/recommendations.js';
import { DeepSeekError } from '../errors/deep-seek-error.js';

import {
  toRecommendationCandidate,
} from '../helpers/recommendation-candidate.js';

import {
  recommendationAnalysisSchema,
} from '../schemas/recommendation.js';

import type {
  AiAnalysis,
} from '../schemas/listing-search.js';

import type {
  SearchFiltersRequest,
} from '../schemas/search-filters.js';

import type {
  RecommendationAnalysis,
} from '../schemas/recommendation.js';

import type {
  RecommendationInput,
} from '../types/recommendation.js';

import type {
  Listing,
  RankedListing,
} from '../types/listing-ranking.js';

export type RecommendationGenerator = (
  input: RecommendationInput,
) => Promise<RecommendationAnalysis>;

export interface RecommendationReason {
  listingId: string;
  rank: number;
  reason: string;
}

interface RecommendationResult<T extends Listing> {
  recommendations: RankedListing<T>[];
  reasons: RecommendationReason[];
  aiAnalysis: AiAnalysis;
}

function getDefaultReason(
  listing: RankedListing,
): string {
  const {
    scoreBasis,
    comparison,
  } = listing;

  const comparisonScope =
    comparison.level === 'neighborhood'
      ? 'בשכונה'
      : 'בעיר';

  const tolerance =
    comparison.roomsTolerance === 1
      ? ' ההשוואה כוללת נכסים עם הבדל של עד חדר אחד.'
      : '';

  switch (scoreBasis) {
    case 'combined':
      return (
        `נבחר לפי השוואת המחיר ועסקאות דומות ${comparisonScope}.` +
        tolerance
      );

    case 'neighborhood':
    case 'city':
      return (
        `נבחר לפי השוואה לעסקאות דומות ${comparisonScope}.` +
        tolerance
      );

    case 'price':
      return 'נבחר לפי השוואת המחיר לנכסים דומים.';

    case 'unavailable':
      return 'אין מספיק נתונים להערכת הנכס.';
  }
}

function defaultReasons<T extends Listing>(
  listings: RankedListing<T>[],
): RecommendationReason[] {
  return listings.map((listing, index) => ({
    listingId: listing.listingId,
    rank: index + 1,
    reason: getDefaultReason(listing),
  }));
}

export async function resolveRecommendations<
  T extends Listing,
>(
  ranked: RankedListing<T>[],
  filters: SearchFiltersRequest,
  generate?: RecommendationGenerator,
): Promise<RecommendationResult<T>> {
  const {
    maxCandidates,
    maxRecommendations,
  } = RECOMMENDATION_CONFIG;

  const eligible = ranked.filter(
    (listing) => listing.score !== null,
  );

  const fallback = eligible.slice(
    0,
    maxRecommendations,
  );

  const reasons = defaultReasons(fallback);

  if (!eligible.length) {
    return {
      recommendations: [],
      reasons: [],
      aiAnalysis: {
        status: 'skipped',
        analysis: null,
      },
    };
  }

  const strategy = filters.strategy?.trim();

  if (!strategy) {
    return {
      recommendations: fallback,
      reasons,
      aiAnalysis: {
        status: 'default',
        analysis: null,
      },
    };
  }

  if (!generate) {
    return {
      recommendations: fallback,
      reasons,
      aiAnalysis: {
        status: 'fallback',
        analysis: null,
      },
    };
  }

  const searchFilters = Object.fromEntries(
    Object.entries(filters).filter(
      ([key]) =>
        key !== 'page' &&
        key !== 'pageSize' &&
        key !== 'strategy',
    ),
  ) as RecommendationInput['filters'];

  const candidates = eligible.slice(
    0,
    maxCandidates,
  );

  const input: RecommendationInput = {
    dataType: 'mock_historical',
    filters: searchFilters,
    strategy,
    matchingCount: ranked.length,
    candidates: candidates.map(
      toRecommendationCandidate,
    ),
  };

  try {
    const analysis =
      recommendationAnalysisSchema.parse(
        await generate(input),
      );

    const candidateMap = new Map(
      candidates.map((listing) => [
        listing.listingId,
        listing,
      ]),
    );

    const recommendations =
      analysis.recommendations.map(
        ({ listingId }) => {
          const listing = candidateMap.get(
            listingId,
          );

          if (!listing) {
            throw new Error(
              'AI returned an unknown listing ID',
            );
          }

          return listing;
        },
      );

    return {
      recommendations,
      reasons: analysis.recommendations.map(
        (item, index) => ({
          listingId: item.listingId,
          rank: index + 1,
          reason: item.reason,
        }),
      ),
      aiAnalysis: {
        status: 'success',
        analysis,
      },
    };
  } catch (error) {
    console.warn('[recommendations] AI fallback', {
      code: error instanceof DeepSeekError
        ? error.code
        : 'unexpected_error',
      errorName: error instanceof Error
        ? error.name
        : 'UnknownError',
      candidateCount: candidates.length,
      matchingCount: ranked.length,
    });

    return {
      recommendations: fallback,
      reasons,
      aiAnalysis: {
        status: 'fallback',
        analysis: null,
      },
    };
  }
}