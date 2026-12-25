import { z } from 'zod';

import type { DeepSeekClient } from './connection.js';

import { DeepSeekError } from '../../errors/deep-seek-error.js';

import {
  RECOMMENDATION_CONFIG,
} from '../../config/recommendations.js';

import {
  recommendationAnalysisSchema,
  type RecommendationAnalysis,
} from '../../schemas/recommendation.js';

import type {
  RecommendationInput,
} from '../../types/recommendation.js';

import {
  smokeSystemPrompt,
  smokeUserPrompt,
  recommendationSystemPrompt,
} from './prompt.js';

const smokeResponseSchema = z.strictObject({
  ok: z.literal(true),
});

export async function smokeCheck(
  client: DeepSeekClient,
): Promise<{ status: 'ok' }> {
  await client.completeJson(
    {
      messages: [
        {
          role: 'system',
          content: smokeSystemPrompt,
        },
        {
          role: 'user',
          content: smokeUserPrompt,
        },
      ],
      maxTokens: 64,
    },
    smokeResponseSchema,
  );

  return { status: 'ok' };
}

export async function generateRecommendations(
  client: DeepSeekClient,
  input: RecommendationInput,
): Promise<RecommendationAnalysis> {
  if (
    input.candidates.length === 0 ||
    input.candidates.length >
      RECOMMENDATION_CONFIG.maxCandidates
  ) {
    throw new RangeError(
      'Invalid recommendation candidate count',
    );
  }

  const result = await client.completeJson(
    {
      messages: [
        {
          role: 'system',
          content: recommendationSystemPrompt,
        },
        {
          role: 'user',
          content: JSON.stringify(input),
        },
      ],
      maxTokens: RECOMMENDATION_CONFIG.maxTokens,
    },
    recommendationAnalysisSchema,
  );

  const candidateIds = new Set(
    input.candidates.map(({ listingId }) => listingId),
  );

  if (
    result.recommendations.some(
      ({ listingId }) => !candidateIds.has(listingId),
    )
  ) {
    throw new DeepSeekError('invalid_response');
  }

  return result;
}