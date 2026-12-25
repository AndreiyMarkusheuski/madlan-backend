import type { PrismaClient } from '@prisma/client';
import type { Deal } from '../schemas/deal.js';

type DealDatabase = Pick<PrismaClient, 'deal'>;

export function createDealRepository(prisma: DealDatabase) {
  return {
    async insertMany(deals: Deal[]): Promise<number> {
      const { count } = await prisma.deal.createMany({
        data: deals,
        skipDuplicates: true,
      });

      return count;
    },
  };
}

export type DealRepository = ReturnType<
  typeof createDealRepository
>;