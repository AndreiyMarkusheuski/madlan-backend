import { z } from 'zod';

import { propertySchema } from './property.js';

export const dealSchema = propertySchema.extend({
  dealId: z.string().min(1),
  dealDate: z.date(),
  datePrecision: z.enum(['MONTH', 'DAY']),
  source: z.string().nullable(),
});

export type Deal = z.infer<typeof dealSchema>;