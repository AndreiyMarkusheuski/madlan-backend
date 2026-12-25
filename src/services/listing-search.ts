import type { Prisma } from '@prisma/client';

import type {
  ListingRepository,
} from '../repositories/listing.js';

import type {
  SearchFiltersRequest,
} from '../schemas/search-filters.js';

import type {
  ComparisonResult,
} from '../types/listing-ranking.js';

import type { Cache } from '../types/cache.js';

import {
  toListingWithBenchmark,
} from '../helpers/listing-benchmark.js';

import {
  getHardFilterEntries,
} from '../helpers/search-identity.js';

import {
  rankListingsWithBenchmarks,
} from './listing-ranking.js';

import type {
  RecommendationGenerator,
} from './listing-recommendations.js';

export interface SearchDependencies {
  listings: Pick<ListingRepository, 'findMany'>;
  generateRecommendations?: RecommendationGenerator;
  cache?: Cache;
}

export function buildWhereClause(
  filters: SearchFiltersRequest,
): Prisma.ListingWhereInput {
  const roomConditions: Prisma.ListingWhereInput[] = [];

  if (filters.rooms?.length) {
    roomConditions.push({
      rooms: {
        in: filters.rooms,
      },
    });
  }

  if (filters.roomsAtLeast !== undefined) {
    roomConditions.push({
      rooms: {
        gte: filters.roomsAtLeast,
      },
    });
  }

  return {
    city: filters.city,
    neighborhood: filters.neighborhood,

    propertyType: filters.propertyTypes
      ? {
          in: filters.propertyTypes,
        }
      : undefined,

    priceNis: {
      gt: 0,
      gte: filters.minPriceNis,
      lte: filters.maxPriceNis,
    },

    OR: roomConditions.length
      ? roomConditions
      : undefined,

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
        ? {
            gte: filters.minYearBuilt,
          }
        : undefined,

    hasElevator: filters.hasElevator,
    hasParking: filters.hasParking,
    hasBalcony: filters.hasBalcony,
    hasSafeRoom: filters.hasSafeRoom,
  };
}

export function hasActiveFilters(
  filters: SearchFiltersRequest,
): boolean {
  return getHardFilterEntries(filters).length > 0;
}

export async function getRankedListings(
  filters: SearchFiltersRequest,
  dependencies: Pick<SearchDependencies, 'listings'>,
) {
  const records = await dependencies.listings.findMany(
    buildWhereClause(filters),
  );

  const mapped = records.map(toListingWithBenchmark);

  const listings = mapped.map(
    ({ listing }) => listing,
  );

  const benchmarks = new Map<string, ComparisonResult>(
    mapped.map(({ listing, benchmark }) => [
      listing.listingId,
      benchmark,
    ]),
  );

  return rankListingsWithBenchmarks(
    listings,
    benchmarks,
    {
      hasActiveFilters: hasActiveFilters(filters),
    },
  );
}