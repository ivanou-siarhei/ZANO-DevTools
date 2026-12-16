export interface ValidationError {
  code: string;
  message: string;
  field?: string;
  pointer?: string;
}

export interface Warning {
  code: string;
  message: string;
  field?: string;
  pointer?: string;
}

export type Result<T> =
  { ok: true; value: T; warnings: Warning[] } | { ok: false; errors: ValidationError[] };

export function ok<T>(value: T, warnings: Warning[] = []): Result<T> {
  return { ok: true, value, warnings };
}

export function err<T = never>(errors: ValidationError | ValidationError[]): Result<T> {
  return {
    ok: false,
    errors: Array.isArray(errors) ? errors : [errors],
  };
}

/** Exact upper bound of unsigned 64-bit integers (2^64 - 1). */
export const UINT64_MAX = 18446744073709551615n;
export const UINT64_MAX_STR = "18446744073709551615";

/** IEEE 754 JavaScript Number safe integer bounds (-(2^53 - 1) .. 2^53 - 1). */
export const MAX_SAFE_INTEGER_BIGINT = 9007199254740991n;
export const MIN_SAFE_INTEGER_BIGINT = -9007199254740991n;
