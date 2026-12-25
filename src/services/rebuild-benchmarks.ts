import type { Prisma } from '@prisma/client';

import type {
  HistoricalDeal,
} from '../types/listing-ranking.js';

import { compareListing } from './listing-comparison.js';

type BenchmarkDatabase = Pick<
  Prisma.TransactionClient,
  'deal' | 'listing'
>;

function getGroupKey(
  city: string,
  propertyType: string,
): string {
  return JSON.stringify([city, propertyType]);
}

function groupDeals(
  deals: readonly HistoricalDeal[],
): Map<string, HistoricalDeal[]> {
  const groups = new Map<string, HistoricalDeal[]>();

  for (const deal of deals) {
    const key = getGroupKey(
      deal.city,
      deal.propertyType,
    );

    const group = groups.get(key);

    if (group) {
      group.push(deal);
    } else {
      groups.set(key, [deal]);
    }
  }

  return groups;
}

export async function rebuildBenchmarks(
  database: BenchmarkDatabase,
): Promise<void> {
  const listings = await database.listing.findMany();

  if (!listings.length) {
    return;
  }

  const deals = await database.deal.findMany({
    where: {
      priceNis: { gt: 0 },
      sizeSqm: { gt: 0 },
    },
    select: {
      dealId: true,
      city: true,
      neighborhood: true,
      propertyType: true,
      rooms: true,
      sizeSqm: true,
      priceNis: true,
      dealDate: true,
    },
  });

  const groups = groupDeals(deals);

  for (const listing of listings) {
    const key = getGroupKey(
      listing.city,
      listing.propertyType,
    );

    const comparison = compareListing(
      listing,
      groups.get(key) ?? [],
    );

    await database.listing.update({
      where: {
        listingId: listing.listingId,
      },
      data: {
        comparisonLevel: comparison.level,
        comparisonRoomsTolerance:
          comparison.roomsTolerance,
        comparisonScore: comparison.comparisonScore,
        medianPricePerSqmNis:
          comparison.medianPricePerSqmNis,
        comparableDealsCount: comparison.groupSize,
        comparisonFromDate: comparison.fromDate
          ? new Date(comparison.fromDate)
          : null,
        comparisonToDate: comparison.toDate
          ? new Date(comparison.toDate)
          : null,
        comparableDealIds: comparison.comparableDealIds,
        comparisonUnavailableReason:
          comparison.unavailableReason,
      },
    });
  }
}