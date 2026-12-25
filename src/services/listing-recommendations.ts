import { RECOMMENDATION_CONFIG } from '../config/recommendations.js';

import {
  toRecommendationCandidate,
} from '../helpers/recommendation-candidate.js';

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

interface RecommendationResult<T extends Listing> {
  recommendations: RankedListing<T>[];
  aiAnalysis: AiAnalysis;
}

export async function resolveRecommendations<T extends Listing>(
  ranked: RankedListing<T>[],
  filters: SearchFiltersRequest,
  generate?: RecommendationGenerator,
): Promise<RecommendationResult<T>> {
  const {
    maxCandidates,
    maxRecommendations,
  } = RECOMMENDATION_CONFIG;

  const fallback = ranked.slice(0, maxRecommendations);

  if (!ranked.length) {
    return {
      recommendations: [],
      aiAnalysis: {
        status: 'skipped',
        analysis: null,
      },
    };
  }

  if (!generate) {
    return {
      recommendations: fallback,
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

  const candidates = ranked.slice(0, maxCandidates);

  const input: RecommendationInput = {
    dataType: 'mock_historical',
    filters: searchFilters,
    strategy: filters.strategy ?? null,
    matchingCount: ranked.length,
    candidates: candidates.map(toRecommendationCandidate),
  };

  try {
    const analysis = await generate(input);

    const candidateMap = new Map(
      candidates.map((listing) => [
        listing.listingId,
        listing,
      ]),
    );

    const recommendations = analysis.recommendations.map(
      ({ listingId }) => {
        const listing = candidateMap.get(listingId);

        if (!listing) {
          throw new Error('AI returned an unknown listing ID');
        }

        return listing;
      },
    );

    return {
      recommendations,
      aiAnalysis: {
        status: 'success',
        analysis,
      },
    };
  } catch {
    return {
      recommendations: fallback,
      aiAnalysis: {
        status: 'fallback',
        analysis: null,
      },
    };
  }
}