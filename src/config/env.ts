import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  ENABLE_DEAL_IMPORT: z.enum(['true', 'false']).default('false'),

  REDIS_HOST: z.string().optional(),
  REDIS_PASSWORD: z.string().optional(),

  DEEPSEEK_API_KEY: z.string().trim().optional(),
  DEEPSEEK_MODEL: z.string().trim().min(1).default('deepseek-flash'),
});

const parsed = envSchema.parse(process.env);

export const env = {
  port: parsed.PORT,
  enableDealImport: parsed.ENABLE_DEAL_IMPORT === 'true',

  redisHost: parsed.REDIS_HOST,
  redisPassword: parsed.REDIS_PASSWORD,

  deepSeekApiKey: parsed.DEEPSEEK_API_KEY,
  deepSeekModel: parsed.DEEPSEEK_MODEL,
};