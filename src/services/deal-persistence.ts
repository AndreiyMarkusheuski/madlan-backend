import type { PrismaClient } from '@prisma/client';
import type { InsertDeals } from './import-deals.js';

type DealWriter = Pick<PrismaClient, 'deal'>;

export function createDealPersistence(prisma: DealWriter): InsertDeals {
  return async (deals) => {
    const result = await prisma.deal.createMany({ data: deals, skipDuplicates: true });
    return result.count;
  };
}
