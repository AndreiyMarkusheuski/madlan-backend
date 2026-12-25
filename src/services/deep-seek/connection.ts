import { z } from 'zod';

import { DeepSeekError } from '../../errors/deep-seek-error.js';

import type {
  DeepSeekOptions,
  CompletionOptions,
} from '../../types/deep-seek.js';

const API_URL = 'https://api.deepseek.com/chat/completions';
const DEFAULT_TIMEOUT_MS = 15_000;

const responseSchema = z.object({
  choices: z.array(
    z.object({
      finish_reason: z.string().nullable(),
      message: z.object({
        content: z.string().max(32_768).nullable(),
      }),
    }),
  ).length(1),
});

function validateStatus(status: number): void {
  switch (status) {
    case 401:
    case 403:
      throw new DeepSeekError('provider_unauthorized');

    case 402:
      throw new DeepSeekError('provider_insufficient_balance');

    case 429:
      throw new DeepSeekError('provider_rate_limit');

    default:
      if (status >= 500) {
        throw new DeepSeekError('provider_unavailable');
      }

      if (status < 200 || status >= 300) {
        throw new DeepSeekError('provider_error');
      }
  }
}

export function createDeepSeekClient({
  key,
  model,
  request = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: DeepSeekOptions) {
  async function completeJson<T>(
    options: CompletionOptions,
    schema: z.ZodType<T>,
  ): Promise<T> {
    if (!key.trim()) {
      throw new DeepSeekError('missing_api_key');
    }

    const signal = AbortSignal.timeout(timeoutMs);

    let response: Response;

    try {
      response = await request(API_URL, {
        method: 'POST',
        redirect: 'error',

        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          model,
          messages: options.messages,

          response_format: {
            type: 'json_object',
          },

          thinking: {
            type: 'disabled',
          },

          max_tokens: options.maxTokens,
          stream: false,
        }),

        signal,
      });
    } catch (error) {
      throw new DeepSeekError(
        signal.aborted
          ? 'provider_timeout'
          : 'provider_unavailable',
        { cause: error },
      );
    }

    if (!response.ok) {
      console.warn('[deepseek] Provider HTTP error', {
        status: response.status,
      });
    }

    validateStatus(response.status);

    let payload: unknown;

    try {
      payload = await response.json();
    } catch (error) {
      throw new DeepSeekError(
        signal.aborted
          ? 'provider_timeout'
          : 'invalid_response',
        { cause: error },
      );
    }

    const parsed = responseSchema.safeParse(payload);

    if (!parsed.success) {
      console.warn('[deepseek] Invalid response envelope', {
        issueCodes: parsed.error.issues.map(
          ({ code }) => code,
        ),
      });

      throw new DeepSeekError('invalid_response');
    }

    const choice = parsed.data.choices[0];

    if (!choice) {
      throw new DeepSeekError('invalid_response');
    }

    if (choice.finish_reason !== 'stop') {
      console.warn('[deepseek] Incomplete response', {
        finishReason: choice.finish_reason,
        maxTokens: options.maxTokens,
      });

      throw new DeepSeekError('incomplete_response');
    }

    const content = choice.message.content;

    if (!content?.trim()) {
      console.warn('[deepseek] Empty response content');

      throw new DeepSeekError('invalid_response');
    }

    let json: unknown;

    try {
      json = JSON.parse(content);
    } catch {
      console.warn('[deepseek] Invalid JSON content', {
        contentLength: content.length,
      });

      throw new DeepSeekError('invalid_response');
    }

    const result = schema.safeParse(json);

    if (!result.success) {
      console.warn('[deepseek] Response validation failed', {
        issueCodes: result.error.issues.map(
          ({ code }) => code,
        ),
      });

      throw new DeepSeekError('invalid_response');
    }

    return result.data;
  }

  return {
    completeJson,
  };
}

export type DeepSeekClient =
  ReturnType<typeof createDeepSeekClient>;