import type { ErrorCode } from './error-codes.js';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly errorCode: ErrorCode,
    options?: ErrorOptions,
  ) {
    super(errorCode, options);

    this.name = new.target.name;
  }
}