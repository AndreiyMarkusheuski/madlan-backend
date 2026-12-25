import { z } from 'zod';

import {
  listingSchema,
} from '../schemas/listing-search.js';

import type {
  ListingResultsRequest,
  ListingResultsResponse,
} from '../schemas/listing-results.js';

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

const rankedListingsSchema = z.array(listingSchema);

type RankedListings = z.infer<
  typeof rankedListingsSchema
>;

const withSearchCache =
  createCachedSearch<RankedListings>();

type ResultsDependencies = Pick<
  SearchDependencies,
  'listings' | 'cache'
>;

export async function searchListingResults(
  filters: ListingResultsRequest,
  dependencies: ResultsDependencies,
): Promise<ListingResultsResponse> {
  const ranked = await withSearchCache({
    scope: 'results',

    filters,
    cache: dependencies.cache,

    schema: rankedListingsSchema,

    execute: () =>
      getRankedListings(
        filters,
        dependencies,
      ),
  });

  const { page, pageSize } = filters;

  const offset = (page - 1) * pageSize;

  return {
    dataType: 'mock_historical',

    searchId: buildSearchId(filters),

    matchingCount: ranked.length,

    page,
    pageSize,

    listings: ranked.slice(
      offset,
      offset + pageSize,
    ),
  };
}