export const RATE_LIMIT_CONFIG = {
  global: {
    max: 100,
    timeWindow: '1 minute',
  },

  results: {
    max: 120,
    timeWindow: '1 minute',
  },

  recommendations: {
    max: 30,
    timeWindow: '1 minute',
  },
} as const;