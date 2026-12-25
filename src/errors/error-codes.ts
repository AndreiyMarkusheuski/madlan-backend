export const ERROR_CODES = {
  BROWSER_UPLOAD_DISABLED: 'browser_upload_disabled',
  EXPECTED_MULTIPART: 'expected_multipart',
  EXPECTED_FILE: 'expected_file',
  FILE_TOO_LARGE: 'file_too_large',
  INVALID_UPLOAD: 'invalid_upload',
  INSERT_FAILED: 'insert_failed',
  INTERNAL_SERVER_ERROR: 'internal_server_error',
  BAD_REQUEST: 'bad_request',
  INVALID_REQUEST: 'invalid_request',
  SEARCH_UNAVAILABLE: 'search_unavailable',
  INVALID_CSV: 'invalid_csv',
  EMPTY_CSV: 'empty_csv',
  RATE_LIMIT_EXCEEDED: 'rate_limit_exceeded',
} as const;

export type ErrorCode =
  (typeof ERROR_CODES)[keyof typeof ERROR_CODES];