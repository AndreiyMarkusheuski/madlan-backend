export const CACHE_CONFIG = {
    search: {
      prefix: 'madlan:search:v1:',
      ttlSeconds: 30 * 60,
      generationTtlSeconds: 24 * 60 * 60,
    },
  
    connection: {
      timeoutMs: 1500,
      commandTimeoutMs: 500,
    },
  } as const;