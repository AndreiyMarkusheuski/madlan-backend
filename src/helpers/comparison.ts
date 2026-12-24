import type { z } from 'zod';
import type { Deal } from '../schemas/deal.js';
import type { comparisonSchema, searchRequestSchema } from '../schemas/search-deals.js';
import { comparisonPrice } from './deals.js';

type RoomRange = Pick<z.infer<typeof searchRequestSchema>['filters'], 'minRooms' | 'maxRooms'>;
type Comparison = z.infer<typeof comparisonSchema>;

export function buildComparison(subject: Deal, candidates: readonly Deal[], range: RoomRange): Comparison {
  const hasRange = range.minRooms !== undefined || range.maxRooms !== undefined;
  const min = hasRange ? (range.minRooms === undefined ? -Infinity : range.minRooms - 0.5) : subject.rooms - 0.5;
  const max = hasRange ? (range.maxRooms === undefined ? Infinity : range.maxRooms + 0.5) : subject.rooms + 0.5;
  const comparable = candidates.flatMap((deal) => {
    const price = comparisonPrice(deal);
    return deal.dealId !== subject.dealId && deal.city === subject.city && deal.propertyType === subject.propertyType &&
      deal.rooms >= min && deal.rooms <= max && price !== null ? [{ deal, price }] : [];
  });
  const prices = comparable.map(({ price }) => price).sort((a, b) => a - b);
  const middle = Math.floor(prices.length / 2);
  const median = prices.length === 0 ? null : prices.length % 2 ? prices[middle] : (prices[middle - 1] + prices[middle]) / 2;
  const dates = comparable.map(({ deal }) => deal.dealDate.toISOString().slice(0, 10)).sort();
  const subjectPrice = comparisonPrice(subject);
  return {
    groupSize: comparable.length,
    period: dates.length ? { fromDate: dates[0], toDate: dates[dates.length - 1] } : null,
    medianPricePerSqmNis: median,
    comparableDealIds: comparable.map(({ deal }) => deal.dealId),
    ...(comparable.length >= 5 && median !== null && subjectPrice !== null ? { percentageDifference: (subjectPrice - median) / median * 100 } : {}),
  };
}
