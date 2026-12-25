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

    async findHistory(city: string, propertyType: string) {
      return prisma.deal.findMany({
        where: {
          city,
          propertyType,
          priceNis: { gt: 0 },
          sizeSqm: { gt: 0 },
        },
        select: {
          dealId: true,
          priceNis: true,
          sizeSqm: true,
          neighborhood: true,
          dealDate: true,
          city: true,
          propertyType: true,
          rooms: true,
        },
      });
    },
  };
}

export type DealRepository = ReturnType<typeof createDealRepository>;