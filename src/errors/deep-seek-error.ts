export type DeepSeekErrorCode =
  | 'missing_api_key'
  | 'provider_timeout'
  | 'provider_unavailable'
  | 'provider_unauthorized'
  | 'provider_insufficient_balance'
  | 'provider_rate_limit'
  | 'provider_error'
  | 'invalid_response'
  | 'incomplete_response';

export class DeepSeekError extends Error {
  constructor(
    public readonly code: DeepSeekErrorCode,
    options?: ErrorOptions,
  ) {
    super(code, options);

    this.name = 'DeepSeekError';
  }
}