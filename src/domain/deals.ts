export type Deal = {
  dealId: string;
  city: string;
  neighborhood: string | null;
  street: string | null;
  propertyType: string;
  rooms: number;
  sizeSqm: number | null;
  floor: number | null;
  totalFloors: number | null;
  yearBuilt: number | null;
  condition: string | null;
  hasElevator: boolean | null;
  hasParking: boolean | null;
  hasBalcony: boolean | null;
  hasSafeRoom: boolean | null;
  dealDate: Date;
  datePrecision: 'MONTH' | 'DAY';
  priceNis: number;
  source: string | null;
};

type Priced = Pick<Deal, 'priceNis'>;

export function eligibleForRecommendation(deal: Priced) {
  return deal.priceNis > 0;
}

export function comparisonPrice(deal: Pick<Deal, 'priceNis' | 'sizeSqm'>) {
  return eligibleForRecommendation(deal) && deal.sizeSqm !== null && deal.sizeSqm > 0
    ? deal.priceNis / deal.sizeSqm
    : null;
}

export function matchesRequiredFeature(value: boolean | null) {
  return value ?? false;
}
