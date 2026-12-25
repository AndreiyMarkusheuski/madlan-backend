import { z } from 'zod';

export const recommendationSchema = z.strictObject({
  listingId: z.string().min(1).max(160),

  reason: z.string().min(1).max(1000),

  advantages: z.array(
    z.string().min(1).max(300),
  ).max(5),

  risks: z.array(
    z.string().min(1).max(300),
  ).max(5),
});

export const recommendationAnalysisSchema = z.strictObject({
  recommendations: z.array(
    recommendationSchema,
  ).min(1).max(3),

  summary: z.string().min(1).max(2000),

  warnings: z.array(
    z.string().min(1).max(500),
  ).max(10),
}).refine(
  ({ recommendations }) =>
    new Set(
      recommendations.map(({ listingId }) => listingId),
    ).size === recommendations.length,
  {
    path: ['recommendations'],
    message: 'Recommendation IDs must be unique',
  },
);

export type Recommendation = z.infer<
  typeof recommendationSchema
>;

export type RecommendationAnalysis = z.infer<
  typeof recommendationAnalysisSchema
>;