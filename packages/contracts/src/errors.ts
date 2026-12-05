/** Stable error codes. Servers send codes; clients localize them. */
export const ERROR_CODES = [
  'UNAUTHORIZED','FORBIDDEN','VALIDATION_FAILED','RESOURCE_NOT_FOUND','CONFLICT',
  'RATE_LIMITED','INTERNAL','SERVICE_UNAVAILABLE','ACCOUNT_DISABLED',
  'ACCOUNT_UNAVAILABLE','REUSE_DETECTED','COUNTRY_REQUIRED','ALREADY_QUEUED',
  'NOT_IN_CALL','DUPLICATE_REPORT','CAPABILITY_UNSUPPORTED',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; details?: Record<string, unknown> };
}
