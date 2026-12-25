export const RANKING_CONFIG = {
  weights: {
    price: 0.7,
    comparison: 0.3,
  },

  comparison: {
    minComparableDeals: 3,
    neutralScore: 50,

    levels: [
      {
        level: 'neighborhood',
        roomsTolerance: 0.5,
      },
      {
        level: 'neighborhood',
        roomsTolerance: 1,
      },
      {
        level: 'city',
        roomsTolerance: 0.5,
      },
      {
        level: 'city',
        roomsTolerance: 1,
      },
    ],
  },

  score: {
    min: 0,
    max: 100,
  },
} as const;