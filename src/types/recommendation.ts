import type {
  SearchFiltersRequest,
} from '../schemas/search-filters.js';

import type {
  ComparisonInfo,
  RankedListing,
} from './listing-ranking.js';

export interface RecommendationCandidate {
  listingId: string;
  description: string;

  city: string;
  neighborhood: string | null;
  propertyType: string;

  rooms: number;
  sizeSqm: number | null;
  floor: number | null;
  yearBuilt: number | null;

  hasElevator: boolean | null;
  hasParking: boolean | null;
  hasBalcony: boolean | null;
  hasSafeRoom: boolean | null;

  priceNis: number;
  pricePerSqmNis: number | null;

  marketComparison: {
    level: ComparisonInfo['level'];
    roomsTolerance: ComparisonInfo['roomsTolerance'];
    comparableCount: number;
    unavailableReason: ComparisonInfo['unavailableReason'];
    medianPricePerSqmNis: number | null;
    deviationPercent: number | null;
    fromDate: string | null;
    toDate: string | null;
  };

  scores: {
    price: number | null;
    comparison: number | null;
    overall: number | null;
    basis: RankedListing['scoreBasis'];
  };
}

export interface RecommendationInput {
  dataType: 'mock_historical';

  filters: Omit<
    SearchFiltersRequest,
    'page' | 'pageSize' | 'strategy'
  >;

  strategy: string | null;

  matchingCount: number;

  candidates: RecommendationCandidate[];
}