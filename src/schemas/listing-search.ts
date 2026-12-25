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

  roomsTolerance: z.union([
    z.literal(0.5),
    z.literal(1),
  ]).nullable(),

  groupSize: z.number().int().nonnegative(),
  medianPricePerSqmNis: z.number().positive().nullable(),

  fromDate: z.iso.date().nullable(),
  toDate: z.iso.date().nullable(),

  comparableDealIds: z.array(z.string()),

  unavailableReason: z.enum([
    'missing_listing_data',
    'insufficient_deals',
  ]).nullable(),
}).refine((comparison) => {
  if (comparison.level !== 'unavailable') {
    return (
      comparison.roomsTolerance !== null &&
      comparison.unavailableReason === null &&
      comparison.groupSize >= 3 &&
      comparison.medianPricePerSqmNis !== null &&
      comparison.fromDate !== null &&
      comparison.toDate !== null &&
      comparison.fromDate <= comparison.toDate &&
      comparison.comparableDealIds.length === comparison.groupSize &&
      new Set(comparison.comparableDealIds).size === comparison.groupSize
    );
  }

  return (
    comparison.roomsTolerance === null &&
    comparison.unavailableReason !== null &&
    comparison.medianPricePerSqmNis === null &&
    comparison.fromDate === null &&
    comparison.toDate === null &&
    comparison.comparableDealIds.length === 0
  );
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

  priceScore: scoreSchema.nullable(),
  comparisonScore: scoreSchema.nullable(),
  score: scoreSchema.nullable(),

  scoreBasis: z.enum([
    'combined',
    'price',
    'neighborhood',
    'city',
    'unavailable',
  ]),

  comparison: comparisonSchema,
}).refine((listing) => {
  const {
    priceScore,
    comparisonScore,
    score,
    scoreBasis,
    comparison,
    neighborhood,
    sizeSqm,
  } = listing;

  const hasComparison =
    comparison.level !== 'unavailable';

  if (
    hasComparison !==
    (comparisonScore !== null)
  ) {
    return false;
  }

  if (hasComparison && sizeSqm === null) {
    return false;
  }

  if (
    comparison.level === 'neighborhood' &&
    !neighborhood
  ) {
    return false;
  }

  if (
    comparison.comparableDealIds.includes(
      listing.sourceDealId,
    )
  ) {
    return false;
  }

  if (comparison.level === 'unavailable') {
    switch (comparison.unavailableReason) {
      case 'missing_listing_data':
        if (
          sizeSqm !== null ||
          comparison.groupSize !== 0
        ) {
          return false;
        }
        break;

      case 'insufficient_deals':
        if (
          sizeSqm === null ||
          comparison.groupSize >= 3
        ) {
          return false;
        }
        break;
    }
  }

  switch (scoreBasis) {
    case 'combined':
      return (
        score !== null &&
        priceScore !== null &&
        comparisonScore !== null
      );

    case 'price':
      return (
        score !== null &&
        priceScore !== null &&
        comparisonScore === null
      );

    case 'neighborhood':
    case 'city':
      return (
        score !== null &&
        comparisonScore !== null &&
        comparison.level === scoreBasis
      );

    case 'unavailable':
      return (
        score === null &&
        priceScore === null &&
        comparisonScore === null
      );
  }
});

export const aiAnalysisSchema = z.discriminatedUnion(
  'status',
  [
    z.strictObject({
      status: z.literal('default'),
      analysis: z.null(),
    }),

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

export type AiAnalysis = z.infer<
  typeof aiAnalysisSchema
>;