import type {
  StrategyPreferences,
  StrategyPriorities,
} from '../schemas/strategy.js';

export interface Listing {
  listingId: string;
  sourceDealId: string;
  city: string;
  neighborhood: string | null;
  propertyType: string;
  rooms: number;
  sizeSqm: number | null;
  priceNis: number;
  description: string;

  floor?: number | null;
  yearBuilt?: number | null;
  hasElevator?: boolean | null;
  hasParking?: boolean | null;
  hasBalcony?: boolean | null;
  hasSafeRoom?: boolean | null;
}

export interface HistoricalDeal {
  dealId: string;
  city: string;
  neighborhood: string | null;
  propertyType: string;
  rooms: number;
  sizeSqm: number | null;
  priceNis: number;
  dealDate: Date;
}

export interface ComparableDeal extends HistoricalDeal {
  sizeSqm: number;
}

export type ComparisonLevel =
  | 'neighborhood'
  | 'city'
  | 'unavailable';

export interface ComparisonInfo {
  level: ComparisonLevel;
  groupSize: number;
  medianPricePerSqmNis: number | null;
  fromDate: string | null;
  toDate: string | null;
  comparableDealIds: string[];
}

export interface ComparisonResult extends ComparisonInfo {
  comparisonScore: number;
}

export interface RankingOptions {
  preferences?: StrategyPreferences;
  priorities?: StrategyPriorities;
}

export type RankedListing<T extends Listing = Listing> = T & {
  priceScore: number;
  comparisonScore: number;
  preferenceScore?: number;
  score: number;
  comparison: ComparisonInfo;
};