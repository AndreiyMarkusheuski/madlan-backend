import { z } from 'zod';

import {
  recommendationAnalysisSchema,
} from './recommendation.js';

const scoreSchema = z.number().min(0).max(100);

export const comparisonSchema = z.strictObject({
  level: z.enum([
    'neighborhood',
    'city',
    'unavailable',
  ]),

  groupSize: z.number().int().nonnegative(),
  medianPricePerSqmNis: z.number().positive().nullable(),

  fromDate: z.iso.date().nullable(),
  toDate: z.iso.date().nullable(),

  comparableDealIds: z.array(z.string()),
});

export const listingSchema = z.strictObject({
  listingId: z.string(),
  sourceDealId: z.string(),

  city: z.string(),
  neighborhood: z.string().nullable(),
  propertyType: z.string(),

  rooms: z.number().positive(),
  sizeSqm: z.number().positive().nullable(),
  priceNis: z.number().int().positive(),
  description: z.string(),

  floor: z.number().int().nullable().optional(),
  yearBuilt: z.number().int().nullable().optional(),

  hasElevator: z.boolean().nullable().optional(),
  hasParking: z.boolean().nullable().optional(),
  hasBalcony: z.boolean().nullable().optional(),
  hasSafeRoom: z.boolean().nullable().optional(),

  priceScore: scoreSchema,
  comparisonScore: scoreSchema,
  preferenceScore: scoreSchema.optional(),
  score: scoreSchema,

  comparison: comparisonSchema,
});

export const aiAnalysisSchema = z.discriminatedUnion(
  'status',
  [
    z.strictObject({
      status: z.literal('success'),
      analysis: recommendationAnalysisSchema,
    }),

    z.strictObject({
      status: z.literal('fallback'),
      analysis: z.null(),
    }),

    z.strictObject({
      status: z.literal('skipped'),
      analysis: z.null(),
    }),
  ],
);

export const listingSearchResponseSchema = z.strictObject({
  dataType: z.literal('mock_historical'),

  matchingCount: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),

  listings: z.array(listingSchema),
  recommendations: z.array(listingSchema).max(3),

  aiAnalysis: aiAnalysisSchema.optional(),
});

export type ListingSearchResponse = z.infer<
  typeof listingSearchResponseSchema
>;

export type AiAnalysis = z.infer<
  typeof aiAnalysisSchema
>;

export const cachedSearchSchema = listingSearchResponseSchema
  .omit({
    page: true,
    pageSize: true,
  })
  .extend({
    aiAnalysis: aiAnalysisSchema,
  });

export type CachedSearch = z.infer<
  typeof cachedSearchSchema
>;