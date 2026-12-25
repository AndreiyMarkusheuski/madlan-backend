import {
  listingRecommendationsResponseSchema,
  type ListingRecommendationsRequest,
  type ListingRecommendationsResponse,
} from '../schemas/listing-recommendations.js';

import {
  buildSearchId,
} from '../helpers/search-identity.js';

import {
  createCachedSearch,
} from './with-search-cache.js';

import {
  getRankedListings,
  type SearchDependencies,
} from './listing-search.js';

import {
  resolveRecommendations,
} from './listing-recommendations.js';

const withSearchCache =
  createCachedSearch<ListingRecommendationsResponse>();

async function executeRecommendations(
  filters: ListingRecommendationsRequest,
  dependencies: SearchDependencies,
): Promise<ListingRecommendationsResponse> {
  const ranked = await getRankedListings(
    filters,
    dependencies,
  );

  const {
    recommendations,
    reasons,
    aiAnalysis,
  } = await resolveRecommendations(
    ranked,
    filters,
    dependencies.generateRecommendations,
  );

  const reasonsByListingId = new Map(
    reasons.map((reason) => [
      reason.listingId,
      reason,
    ]),
  );

  return {
    dataType: 'mock_historical',

    searchId: buildSearchId(filters),

    matchingCount: ranked.length,

    status: aiAnalysis.status,

    recommendations: recommendations.map(
      (listing, index) => ({
        ...listing,

        rank: index + 1,

        reason:
          reasonsByListingId.get(listing.listingId)?.reason ??
          'נבחר לפי דירוג הנכס.',
      }),
    ),

    wishesApplied:
      aiAnalysis.status === 'success',

    notice:
      aiAnalysis.status === 'fallback'
        ? 'ההמלצות מבוססות על דירוג הנכסים ללא ניתוח AI.'
        : null,
  };
}

export async function searchRecommendations(
  filters: ListingRecommendationsRequest,
  dependencies: SearchDependencies,
): Promise<ListingRecommendationsResponse> {
  return withSearchCache({
    scope: 'recommendations',

    filters,

    cache: dependencies.cache,

    schema: listingRecommendationsResponseSchema,

    execute: () =>
      executeRecommendations(
        filters,
        dependencies,
      ),

    shouldCache: (result) =>
      result.status !== 'fallback',
  });
}