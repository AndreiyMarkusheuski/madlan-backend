import { z } from 'zod';

import { propertySchema } from './property.js';

export const listingSchema = propertySchema.extend({
  listingId: z.string().min(1).max(160),
  sourceDealId: z.string().min(1),
  description: z.string().min(1).max(2000),
});

export type Listing = z.infer<typeof listingSchema>;