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

export type ComparisonRoomsTolerance = 0.5 | 1;

export type ComparisonUnavailableReason =
  | 'missing_listing_data'
  | 'insufficient_deals';

export interface ComparisonInfo {
  level: ComparisonLevel;
  roomsTolerance: ComparisonRoomsTolerance | null;
  groupSize: number;
  medianPricePerSqmNis: number | null;
  fromDate: string | null;
  toDate: string | null;
  comparableDealIds: string[];
  unavailableReason: ComparisonUnavailableReason | null;
}

export interface ComparisonResult extends ComparisonInfo {
  comparisonScore: number | null;
}

export interface RankingOptions {
  hasActiveFilters?: boolean;
}

export type RankedListing<T extends Listing = Listing> = T & {
  priceScore: number | null;
  comparisonScore: number | null;
  score: number | null;
  scoreBasis:
    | 'combined'
    | 'price'
    | 'neighborhood'
    | 'city'
    | 'unavailable';
  comparison: ComparisonInfo;
};