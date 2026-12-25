import type { Prisma } from '@prisma/client';

import type { DealRepository } from '../repositories/deal.js';
import type { ListingRepository } from '../repositories/listing.js';

import type { SearchFiltersRequest } from '../schemas/search-filters.js';
import type {
  CachedSearch,
  ListingSearchResponse,
} from '../schemas/listing-search.js';

import type { Cache } from '../types/cache.js';

import { buildSearchCacheKey } from '../helpers/search-cache-key.js';
import { createSingleFlight } from '../utils/single-flight.js';

import { rankListings } from './listing-ranking.js';

import {
  resolveRecommendations,
  type RecommendationGenerator,
} from './listing-recommendations.js';

import {
  getSearchGeneration,
  readSearchCache,
  writeSearchCache,
} from './search-cache.js';

export interface SearchDependencies {
  listings: Pick<ListingRepository, 'findMany'>;
  deals: Pick<DealRepository, 'findHistory'>;
  generateRecommendations?: RecommendationGenerator;
  cache?: Cache;
}

const runSearch = createSingleFlight<CachedSearch>();

export function buildWhereClause(
  filters: SearchFiltersRequest,
): Prisma.ListingWhereInput {
  return {
    city: filters.city,
    propertyType: filters.propertyType,
    neighborhood: filters.neighborhood,

    priceNis: {
      gt: 0,
      gte: filters.minPriceNis,
      lte: filters.maxPriceNis,
    },

    rooms: {
      gte: filters.minRooms,
      lte: filters.maxRooms,
    },

    sizeSqm:
      filters.minSizeSqm !== undefined ||
      filters.maxSizeSqm !== undefined
        ? {
            gte: filters.minSizeSqm,
            lte: filters.maxSizeSqm,
          }
        : undefined,

    floor:
      filters.minFloor !== undefined ||
      filters.maxFloor !== undefined
        ? {
            gte: filters.minFloor,
            lte: filters.maxFloor,
          }
        : undefined,

    yearBuilt:
      filters.minYearBuilt !== undefined
        ? { gte: filters.minYearBuilt }
        : undefined,

    hasElevator: filters.hasElevator,
    hasParking: filters.hasParking,
    hasBalcony: filters.hasBalcony,
    hasSafeRoom: filters.hasSafeRoom,
  };
}

function paginateSearch(
  result: CachedSearch,
  page: number,
  pageSize: number,
): ListingSearchResponse {
  const offset = (page - 1) * pageSize;

  return {
    ...result,
    page,
    pageSize,
    listings: result.listings.slice(
      offset,
      offset + pageSize,
    ),
  };
}

async function executeSearch(
  filters: SearchFiltersRequest,
  dependencies: SearchDependencies,
): Promise<CachedSearch> {
  const { city, propertyType } = filters;

  const where = buildWhereClause(filters);

  const [matchingListings, dealHistory] =
    await Promise.all([
      dependencies.listings.findMany(where),
      dependencies.deals.findHistory(city, propertyType),
    ]);

  const ranked = rankListings(
    matchingListings,
    dealHistory,
    {
      preferences: filters.preferences,
      priorities: filters.priorities,
    },
  );

  const {
    recommendations,
    aiAnalysis,
  } = await resolveRecommendations(
    ranked,
    filters,
    dependencies.generateRecommendations,
  );

  return {
    dataType: 'mock_historical',
    matchingCount: ranked.length,
    listings: ranked,
    recommendations,
    aiAnalysis,
  };
}

export async function searchListings(
  filters: SearchFiltersRequest,
  dependencies: SearchDependencies,
): Promise<ListingSearchResponse> {
  const { page, pageSize } = filters;
  const { cache } = dependencies;

  const generation = await getSearchGeneration(cache);

  if (!cache || !generation) {
    const result = await executeSearch(
      filters,
      dependencies,
    );

    return paginateSearch(result, page, pageSize);
  }

  const key = buildSearchCacheKey(
    filters,
    generation,
  );

  const result = await runSearch(key, async () => {
    const cached = await readSearchCache(cache, key);

    if (cached) {
      return cached;
    }

    const result = await executeSearch(
      filters,
      dependencies,
    );

    await writeSearchCache(cache, key, result);

    return result;
  });

  return paginateSearch(result, page, pageSize);
}