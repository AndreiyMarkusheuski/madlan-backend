import type { Cache } from '../../src/types/cache.js';

interface CacheEntry {
  value: string;
  expiresAt: number;
}

export function createMemoryCache(
  now: () => number = Date.now,
): Cache {
  const entries = new Map<string, CacheEntry>();

  function getValue(key: string): string | null {
    const entry = entries.get(key);

    if (!entry) {
      return null;
    }

    if (entry.expiresAt <= now()) {
      entries.delete(key);

      return null;
    }

    return entry.value;
  }

  function setValue(
    key: string,
    value: string,
    ttlSeconds: number,
  ): void {
    entries.set(key, {
      value,
      expiresAt: now() + ttlSeconds * 1000,
    });
  }

  return {
    async get(key) {
      return getValue(key);
    },

    async set(key, value, ttlSeconds) {
      setValue(key, value, ttlSeconds);
    },

    async setIfAbsent(key, value, ttlSeconds) {
      if (getValue(key) !== null) {
        return false;
      }

      setValue(key, value, ttlSeconds);

      return true;
    },

    async delete(key) {
      entries.delete(key);
    },
  };
}