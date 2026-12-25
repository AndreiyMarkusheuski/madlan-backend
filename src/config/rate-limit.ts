export const RATE_LIMIT_CONFIG = {
    global: {
      max: 100,
      timeWindow: '1 minute',
    },
  
    search: {
      max: 5,
      timeWindow: '1 minute',
    },
  } as const;