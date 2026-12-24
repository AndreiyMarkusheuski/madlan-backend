import { z } from 'zod';

const int32 = z.number().int().min(-2147483648).max(2147483647);
export const dealSchema = z.strictObject({
  dealId: z.string().min(1), city: z.string().min(1), neighborhood: z.string().nullable(),
  street: z.string().nullable(), propertyType: z.string().min(1), rooms: z.number().positive(),
  sizeSqm: z.number().positive().nullable(), floor: int32.nullable(),
  totalFloors: int32.nonnegative().nullable(), yearBuilt: int32.nullable(), condition: z.string().nullable(),
  hasElevator: z.boolean().nullable(), hasParking: z.boolean().nullable(), hasBalcony: z.boolean().nullable(),
  hasSafeRoom: z.boolean().nullable(), dealDate: z.date(), datePrecision: z.enum(['MONTH', 'DAY']),
  priceNis: int32.nonnegative(), source: z.string().nullable(),
});
export type Deal = z.infer<typeof dealSchema>;
