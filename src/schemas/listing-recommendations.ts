import { z } from 'zod';

import {
  searchFiltersSchema,
} from './search-filters.js';

import {
  listingSchema,
} from './listing-search.js';

export const listingRecommendationsRequestSchema = z
  .unknown()
  .superRefine((value, ctx) => {
    if (value === null || typeof value !== 'object') {
      return;
    }

    const unsupportedFields = [
      'page',
      'pageSize',
    ] as const;

    for (const field of unsupportedFields) {
      if (Object.hasOwn(value, field)) {
        ctx.addIssue({
          code: 'custom',
          path: [field],
          message: `${field} is not supported by this endpoint`,
        });
      }
    }
  })
  .pipe(searchFiltersSchema);

export const recommendedListingSchema =
  listingSchema.safeExtend({
    rank: z.number().int().min(1).max(3),
    reason: z.string().min(1).max(1000),
  });

export const listingRecommendationsResponseSchema =
  z.strictObject({
    dataType: z.literal('mock_historical'),

    searchId: z.string(),

    matchingCount: z.number().int().nonnegative(),

    status: z.enum([
      'default',
      'success',
      'fallback',
      'skipped',
    ]),

    recommendations: z
      .array(recommendedListingSchema)
      .max(3),

    wishesApplied: z.boolean(),

    notice: z.string().nullable(),
  });

export type ListingRecommendationsRequest = z.infer<
  typeof listingRecommendationsRequestSchema
>;

export type ListingRecommendationsResponse = z.infer<
  typeof listingRecommendationsResponseSchema
>;