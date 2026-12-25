import { z } from 'zod';

import { PROPERTY_TYPES } from '../helpers/dictionaries.js';
import { normalizeCity } from '../helpers/fields.js';

import {
  strategyRequirementsSchema,
  strategyPreferencesSchema,
  strategyPrioritiesSchema,
} from './strategy.js';

export const searchFiltersSchema = strategyRequirementsSchema
  .safeExtend({
    city: z.string()
      .trim()
      .min(1)
      .max(200)
      .transform(normalizeCity),

    propertyType: z.string()
      .trim()
      .min(1)
      .max(100)
      .refine(
        (value) => PROPERTY_TYPES.has(value),
        'Unsupported property type',
      ),

    maxPriceNis: z.number()
      .int()
      .positive()
      .max(2147483647),

    strategy: z.string()
      .trim()
      .max(4000)
      .optional()
      .transform((value) => value || undefined),

    preferences: strategyPreferencesSchema.optional(),
    priorities: strategyPrioritiesSchema.optional(),

    page: z.number().int().min(1).max(100000).default(1),
    pageSize: z.number().int().min(1).max(100).default(20),
  });

export type SearchFiltersRequest = z.infer<
  typeof searchFiltersSchema
>;