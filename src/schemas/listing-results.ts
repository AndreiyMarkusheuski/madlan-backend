import { z } from 'zod';

import {
  searchFiltersSchema,
} from './search-filters.js';

import {
  listingSchema,
} from './listing-search.js';

export const listingResultsRequestSchema = z
  .unknown()
  .superRefine((value, ctx) => {
    if (
      value !== null &&
      typeof value === 'object' &&
      Object.hasOwn(value, 'strategy')
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['strategy'],
        message:
          'strategy is not supported by this endpoint',
      });
    }
  })
  .pipe(searchFiltersSchema);

export const listingResultsResponseSchema =
  z.strictObject({
    dataType: z.literal('mock_historical'),

    searchId: z.string(),

    matchingCount: z.number()
      .int()
      .nonnegative(),

    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),

    listings: z.array(listingSchema),
  });

export type ListingResultsRequest = z.infer<
  typeof listingResultsRequestSchema
>;

export type ListingResultsResponse = z.infer<
  typeof listingResultsResponseSchema
>;