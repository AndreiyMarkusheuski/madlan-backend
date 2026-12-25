import { z } from 'zod';

import { PROPERTY_TYPES } from '../helpers/dictionaries.js';
import { normalizeCity } from '../helpers/fields.js';

const propertyTypeSchema = z.string()
  .trim()
  .min(1)
  .max(100)
  .refine(
    (value) => PROPERTY_TYPES.has(value),
    'Unsupported property type',
  );

const priceSchema = z.number()
  .int()
  .positive()
  .max(2147483647);

const roomsSchema = z.number()
  .positive()
  .max(100);

const sizeSchema = z.number().positive();

const floorSchema = z.number()
  .int()
  .min(-20)
  .max(200);

const yearSchema = z.number()
  .int()
  .min(1800)
  .max(2100);

const uniqueValues = <T>(values: T[]): boolean =>
  new Set(values).size === values.length;

export const searchFiltersSchema = z
  .strictObject({
    city: z.string()
      .trim()
      .min(1)
      .max(200)
      .transform(normalizeCity)
      .optional(),

    neighborhood: z.string()
      .trim()
      .min(1)
      .max(200)
      .optional(),

    propertyTypes: z.array(propertyTypeSchema)
      .min(1)
      .refine(
        uniqueValues,
        'Property types must be unique',
      )
      .optional(),

    rooms: z.array(roomsSchema)
      .min(1)
      .refine(
        uniqueValues,
        'Room values must be unique',
      )
      .optional(),

    roomsAtLeast: roomsSchema.optional(),

    minPriceNis: priceSchema.optional(),
    maxPriceNis: priceSchema.optional(),

    minSizeSqm: sizeSchema.optional(),
    maxSizeSqm: sizeSchema.optional(),

    minFloor: floorSchema.optional(),
    maxFloor: floorSchema.optional(),

    minYearBuilt: yearSchema.optional(),

    hasElevator: z.boolean().optional(),
    hasParking: z.boolean().optional(),
    hasBalcony: z.boolean().optional(),
    hasSafeRoom: z.boolean().optional(),

    strategy: z.string()
      .trim()
      .max(4000)
      .optional()
      .transform((value) => value || undefined),

    page: z.number()
      .int()
      .min(1)
      .max(100000)
      .default(1),

    pageSize: z.number()
      .int()
      .min(1)
      .max(100)
      .default(20),
  })
  .superRefine((value, ctx) => {
    const ranges = [
      ['minPriceNis', 'maxPriceNis'],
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
          message:
            `${maxKey} must be greater than or equal to ${minKey}`,
        });
      }
    }
  });

export type SearchFiltersRequest = z.infer<
  typeof searchFiltersSchema
>;