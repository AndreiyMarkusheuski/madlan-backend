import type { z } from 'zod';
import type { Deal } from '../schemas/deal.js';
import type { searchRequestSchema } from '../schemas/search-deals.js';
import { eligibleForRecommendation } from './deals.js';

type SearchRequest = z.infer<typeof searchRequestSchema>;
type Filters = SearchRequest['filters'];
type Requirement = NonNullable<SearchRequest['profile']>['hardRequirements'][number];

export function matchesBaseFilters(deal: Deal, filters: Filters): boolean {
  const date = deal.dealDate.toISOString().slice(0, 10);
  return eligibleForRecommendation(deal) && deal.city === filters.city && deal.propertyType === filters.propertyType &&
    deal.priceNis <= filters.maxPriceNis && (filters.minRooms === undefined || deal.rooms >= filters.minRooms) &&
    (filters.maxRooms === undefined || deal.rooms <= filters.maxRooms) &&
    (filters.fromDate === undefined || date >= filters.fromDate) && (filters.toDate === undefined || date <= filters.toDate);
}

export function matchesHardRequirements(deal: Deal, requirements: readonly Requirement[]): boolean {
  return requirements.every((requirement) => deal[requirement] === true);
}
