import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { eligibleForRecommendation, comparisonPrice, matchesRequiredFeature } from '../src/helpers/deals.js';

test('keep low prices and unknown areas, exclude zero from both uses', () => {
  assert.equal(eligibleForRecommendation({ priceNis: 0 }), false);
  assert.equal(comparisonPrice({ priceNis: 0, sizeSqm: 10 }), null);
  assert.equal(eligibleForRecommendation({ priceNis: 18000 }), true);
  assert.equal(comparisonPrice({ priceNis: 18000, sizeSqm: null }), null);
  assert.equal(comparisonPrice({ priceNis: 18000, sizeSqm: 73 }), 18000 / 73);
  assert.equal(matchesRequiredFeature(null), false);
});
