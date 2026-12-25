import type {
    RankedListing,
  } from '../types/listing-ranking.js';
  
  import type {
    RecommendationCandidate,
  } from '../types/recommendation.js';
  
  export function toRecommendationCandidate(
    listing: RankedListing,
  ): RecommendationCandidate {
    const {
      comparison,
      priceNis,
      sizeSqm,
    } = listing;
  
    const pricePerSqm =
      sizeSqm !== null && sizeSqm > 0
        ? priceNis / sizeSqm
        : null;
  
    const median = comparison.medianPricePerSqmNis;
  
    const deviation =
      pricePerSqm !== null &&
      median !== null &&
      median > 0
        ? (pricePerSqm / median - 1) * 100
        : null;
  
    return {
      listingId: listing.listingId,
  
      city: listing.city,
      neighborhood: listing.neighborhood,
      propertyType: listing.propertyType,
  
      rooms: listing.rooms,
      sizeSqm,
      floor: listing.floor ?? null,
      yearBuilt: listing.yearBuilt ?? null,
  
      hasElevator: listing.hasElevator ?? null,
      hasParking: listing.hasParking ?? null,
      hasBalcony: listing.hasBalcony ?? null,
      hasSafeRoom: listing.hasSafeRoom ?? null,
  
      priceNis,
  
      pricePerSqmNis:
        pricePerSqm === null
          ? null
          : Math.round(pricePerSqm),
  
      marketComparison: {
        level: comparison.level,
        comparableCount: comparison.groupSize,
        medianPricePerSqmNis: median,
  
        deviationPercent:
          deviation === null
            ? null
            : Number(deviation.toFixed(2)),
  
        fromDate: comparison.fromDate,
        toDate: comparison.toDate,
      },
  
      scores: {
        price: listing.priceScore,
        comparison: listing.comparisonScore,
        preferences: listing.preferenceScore ?? null,
        overall: listing.score,
      },
    };
  }