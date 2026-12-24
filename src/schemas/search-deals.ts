import { z } from 'zod';
import { dealSchema } from './deal.js';

const criterionSchema = z.enum([
  'price_asc', 'price_per_sqm_asc', 'rooms_desc', 'size_sqm_desc',
  'has_elevator', 'has_parking', 'has_balcony', 'has_safe_room',
]);
const requirementSchema = z.enum(['hasElevator', 'hasParking', 'hasBalcony', 'hasSafeRoom']);
const dateSchema = z.iso.date();
const nonemptyString = z.string().min(1);
const uniqueArray = <T>(values: T[]): boolean => new Set(values).size === values.length;

const filtersSchema = z.strictObject({
  city: nonemptyString,
  propertyType: nonemptyString,
  minRooms: z.number().positive().optional(),
  maxRooms: z.number().positive().optional(),
  maxPriceNis: z.number().int().positive(),
  fromDate: dateSchema.optional(),
  toDate: dateSchema.optional(),
}).superRefine((filters, ctx) => {
  if (filters.minRooms !== undefined && filters.maxRooms !== undefined && filters.minRooms > filters.maxRooms) {
    ctx.addIssue({ code: 'custom', path: ['maxRooms'], message: 'maxRooms must be at least minRooms' });
  }
  if (filters.fromDate !== undefined && filters.toDate !== undefined && filters.fromDate > filters.toDate) {
    ctx.addIssue({ code: 'custom', path: ['toDate'], message: 'toDate must be on or after fromDate' });
  }
});

export const searchRequestSchema = z.strictObject({
  filters: filtersSchema,
  pagination: z.strictObject({ page: z.number().int().positive(), pageSize: z.number().int().min(1).max(100) }),
  sort: criterionSchema,
  profile: z.strictObject({
    hardRequirements: z.array(requirementSchema).refine(uniqueArray, 'Requirements must be unique'),
    preferences: z.array(criterionSchema).refine(uniqueArray, 'Preferences must be unique'),
  }).optional(),
});

export const comparisonSchema = z.strictObject({
  groupSize: z.number().int().nonnegative(),
  period: z.strictObject({ fromDate: dateSchema, toDate: dateSchema }).nullable(),
  medianPricePerSqmNis: z.number().positive().nullable(),
  percentageDifference: z.number().optional(),
  comparableDealIds: z.array(nonemptyString).refine(uniqueArray, 'Comparable deal IDs must be unique'),
}).superRefine((comparison, ctx) => {
  const { groupSize, period, medianPricePerSqmNis, percentageDifference, comparableDealIds } = comparison;
  if (groupSize !== comparableDealIds.length) {
    ctx.addIssue({ code: 'custom', path: ['comparableDealIds'], message: 'Count must match groupSize' });
  }
  if (period !== null && period.fromDate > period.toDate) {
    ctx.addIssue({ code: 'custom', path: ['period', 'toDate'], message: 'toDate must be on or after fromDate' });
  }
  if (groupSize === 0 && period !== null) {
    ctx.addIssue({ code: 'custom', path: ['period'], message: 'Empty groups have no period' });
  }
  if (groupSize === 0 && medianPricePerSqmNis !== null) {
    ctx.addIssue({ code: 'custom', path: ['medianPricePerSqmNis'], message: 'Empty groups have no median' });
  }
  if (groupSize > 0 && period === null) {
    ctx.addIssue({ code: 'custom', path: ['period'], message: 'Nonempty groups require a period' });
  }
  if (groupSize > 0 && medianPricePerSqmNis === null) {
    ctx.addIssue({ code: 'custom', path: ['medianPricePerSqmNis'], message: 'Nonempty groups require a median' });
  }
  if (percentageDifference !== undefined && (groupSize < 5 || medianPricePerSqmNis === null)) {
    ctx.addIssue({ code: 'custom', path: ['percentageDifference'], message: 'Requires at least five comparables and a median' });
  }
});

export const searchDealSchema = dealSchema.omit({ source: true }).extend({
  dealDate: dateSchema,
  priceNis: z.number().int().positive(),
  floor: z.number().int().nullable(),
  totalFloors: z.number().int().nullable(),
  yearBuilt: z.number().int().nullable(),
  pricePerSqmNis: z.number().positive().nullable(),
  comparison: comparisonSchema,
  criteria: z.array(criterionSchema),
}).superRefine((deal, ctx) => {
  if (deal.comparison.comparableDealIds.includes(deal.dealId)) {
    ctx.addIssue({ code: 'custom', path: ['comparison', 'comparableDealIds'], message: 'A deal cannot be its own comparable' });
  }
  if (deal.comparison.percentageDifference !== undefined && deal.pricePerSqmNis === null) {
    ctx.addIssue({ code: 'custom', path: ['comparison', 'percentageDifference'], message: 'Requires the candidate price per square metre' });
  }
});

const responseFields = {
  matchingCount: z.number().int().nonnegative(),
  unverifiedCount: z.number().int().nonnegative(),
};
export const searchResponseSchema = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('standard'), ...responseFields, deals: z.array(searchDealSchema) }),
  z.strictObject({ mode: z.literal('personalized'), ...responseFields, deals: z.array(searchDealSchema).max(3) }),
]);
export const searchErrorSchema = z.strictObject({ error: nonemptyString });
