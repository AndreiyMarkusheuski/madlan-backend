import type { Listing } from '../types/listing-ranking.js';
import type { StrategyPreferences } from '../schemas/strategy.js';

export function calculatePreferenceScore(
  listing: Listing,
  preferences: StrategyPreferences = {},
): number | undefined {
  const matches: boolean[] = [];

  if (preferences.neighborhood !== undefined) {
    matches.push(
      listing.neighborhood === preferences.neighborhood,
    );
  }

  if (preferences.minSizeSqm !== undefined) {
    matches.push(
      listing.sizeSqm != null &&
      listing.sizeSqm >= preferences.minSizeSqm,
    );
  }

  if (preferences.minFloor !== undefined) {
    matches.push(
      listing.floor != null &&
      listing.floor >= preferences.minFloor,
    );
  }

  if (preferences.minYearBuilt !== undefined) {
    matches.push(
      listing.yearBuilt != null &&
      listing.yearBuilt >= preferences.minYearBuilt,
    );
  }

  const amenities = [
    'hasElevator',
    'hasParking',
    'hasBalcony',
    'hasSafeRoom',
  ] as const;

  for (const key of amenities) {
    const expected = preferences[key];

    if (expected !== undefined) {
      matches.push(listing[key] === expected);
    }
  }

  if (!matches.length) {
    return undefined;
  }

  const matchedCount = matches.filter(Boolean).length;

  return matchedCount / matches.length * 100;
}