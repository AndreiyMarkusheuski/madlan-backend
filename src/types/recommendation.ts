import type {
    SearchFiltersRequest,
  } from '../schemas/search-filters.js';
  
  export interface RecommendationCandidate {
    listingId: string;
  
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
      level: 'neighborhood' | 'city' | 'unavailable';
      comparableCount: number;
      medianPricePerSqmNis: number | null;
      deviationPercent: number | null;
      fromDate: string | null;
      toDate: string | null;
    };
  
    scores: {
      price: number;
      comparison: number;
      preferences: number | null;
      overall: number;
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