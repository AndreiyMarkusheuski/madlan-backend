import type { Deal } from '../schemas/deal.js';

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
