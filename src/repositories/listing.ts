import type {
  Prisma,
  PrismaClient,
} from '@prisma/client';

import type { Listing } from '../schemas/listing.js';

type ListingDatabase = Pick<PrismaClient, 'listing'>;

export function createListingRepository(
  prisma: ListingDatabase,
) {
  return {
    async insertMany(listings: Listing[]): Promise<number> {
      const { count } = await prisma.listing.createMany({
        data: listings,
        skipDuplicates: true,
      });

      return count;
    },

    async findMany(where: Prisma.ListingWhereInput) {
      return prisma.listing.findMany({
        where,
        select: {
          listingId: true,
          sourceDealId: true,
          priceNis: true,
          sizeSqm: true,
          neighborhood: true,
          description: true,
          city: true,
          propertyType: true,
          rooms: true,

          floor: true,
          yearBuilt: true,
          hasElevator: true,
          hasParking: true,
          hasBalcony: true,
          hasSafeRoom: true,

          comparisonLevel: true,
          comparisonRoomsTolerance: true,
          comparisonScore: true,
          medianPricePerSqmNis: true,
          comparableDealsCount: true,
          comparisonFromDate: true,
          comparisonToDate: true,
          comparableDealIds: true,
          comparisonUnavailableReason: true,
        },
      });
    },
  };
}

export type ListingRepository = ReturnType<
  typeof createListingRepository
>;

export type ListingRecord = Awaited<
  ReturnType<ListingRepository['findMany']>
>[number];