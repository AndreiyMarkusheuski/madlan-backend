export const RANKING_CONFIG = {
  weights: {
    price: 0.7,
    comparison: 0.3,
    preferences: 0.3,
  },

  priorityMultipliers: {
    low: 0.5,
    medium: 1,
    high: 2,
  },

  comparison: {
    minComparableDeals: 5,
    roomsTolerance: 0.5,
    neutralScore: 50,
  },

  score: {
    min: 0,
    max: 100,
  },
} as const;