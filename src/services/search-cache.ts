import { randomUUID } from 'node:crypto';

import type { z } from 'zod';

import { CACHE_CONFIG } from '../config/cache.js';

import type { Cache } from '../types/cache.js';

const GENERATION_KEY =
  `${CACHE_CONFIG.search.prefix}generation`;

export async function getSearchGeneration(
  cache?: Cache,
): Promise<string | null> {
  if (!cache) {
    return null;
  }

  const existing = await cache.get(GENERATION_KEY);

  if (existing !== null) {
    return existing;
  }

  const generation = randomUUID();

  const created = await cache.setIfAbsent(
    GENERATION_KEY,
    generation,
    CACHE_CONFIG.search.generationTtlSeconds,
  );

  if (created) {
    return generation;
  }

  return cache.get(GENERATION_KEY);
}

export async function invalidateSearchCache(
  cache?: Cache,
): Promise<void> {
  if (!cache) {
    return;
  }

  await cache.set(
    GENERATION_KEY,
    randomUUID(),
    CACHE_CONFIG.search.generationTtlSeconds,
  );
}

export async function readSearchCache<T>(
  cache: Cache,
  key: string,
  schema: z.ZodType<T>,
): Promise<T | null> {
  const raw = await cache.get(key);

  if (raw === null) {
    return null;
  }

  try {
    const parsed = schema.safeParse(
      JSON.parse(raw),
    );

    return parsed.success
      ? parsed.data
      : null;
  } catch {
    return null;
  }
}

export async function writeSearchCache<T>(
  cache: Cache,
  key: string,
  value: T,
): Promise<void> {
  await cache.set(
    key,
    JSON.stringify(value),
    CACHE_CONFIG.search.ttlSeconds,
  );
}