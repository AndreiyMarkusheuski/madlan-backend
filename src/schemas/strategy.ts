import { z } from 'zod';

import { PROPERTY_TYPES } from '../helpers/dictionaries.js';
import { normalizeCity } from '../helpers/fields.js';

const priceSchema = z.number().int().positive().max(2147483647);
const roomsSchema = z.number().positive().max(100);
const sizeSchema = z.number().positive();
const floorSchema = z.number().int().min(-20).max(200);
const yearSchema = z.number().int().min(1800).max(2100);

const propertyTypeSchema = z.string().refine(
  (value) => PROPERTY_TYPES.has(value),
  'Unsupported property type',
);

const amenityFields = {
  hasElevator: z.boolean().optional(),
  hasParking: z.boolean().optional(),
  hasBalcony: z.boolean().optional(),
  hasSafeRoom: z.boolean().optional(),
};

export const strategyRequirementsSchema = z
  .strictObject({
    city: z.string()
      .trim()
      .min(1)
      .max(200)
      .transform(normalizeCity)
      .optional(),

    neighborhood: z.string().trim().min(1).max(200).optional(),
    propertyType: propertyTypeSchema.optional(),

    minPriceNis: priceSchema.optional(),
    maxPriceNis: priceSchema.optional(),

    minRooms: roomsSchema.optional(),
    maxRooms: roomsSchema.optional(),

    minSizeSqm: sizeSchema.optional(),
    maxSizeSqm: sizeSchema.optional(),

    minFloor: floorSchema.optional(),
    maxFloor: floorSchema.optional(),

    minYearBuilt: yearSchema.optional(),

    ...amenityFields,
  })
  .superRefine((value, ctx) => {
    const ranges = [
      ['minPriceNis', 'maxPriceNis'],
      ['minRooms', 'maxRooms'],
      ['minSizeSqm', 'maxSizeSqm'],
      ['minFloor', 'maxFloor'],
    ] as const;

    for (const [minKey, maxKey] of ranges) {
      const min = value[minKey];
      const max = value[maxKey];

      if (
        min !== undefined &&
        max !== undefined &&
        min > max
      ) {
        ctx.addIssue({
          code: 'custom',
          path: [maxKey],
          message: `${maxKey} must be greater than or equal to ${minKey}`,
        });
      }
    }
  });

export const strategyPreferencesSchema = z.strictObject({
  neighborhood: z.string().trim().min(1).max(200).optional(),

  minSizeSqm: sizeSchema.optional(),
  minFloor: floorSchema.optional(),
  minYearBuilt: yearSchema.optional(),

  ...amenityFields,
});

const prioritySchema = z.enum(['low', 'medium', 'high']);

export const strategyPrioritiesSchema = z.strictObject({
  price: prioritySchema.optional(),
  marketDiscount: prioritySchema.optional(),
  amenities: prioritySchema.optional(),
});

export type StrategyRequirements = z.infer<
  typeof strategyRequirementsSchema
>;

export type StrategyPreferences = z.infer<
  typeof strategyPreferencesSchema
>;

export type StrategyPriorities = z.infer<
  typeof strategyPrioritiesSchema
>;