import {
  err,
  MAX_SAFE_INTEGER_BIGINT,
  MIN_SAFE_INTEGER_BIGINT,
  ok,
  type Result,
  UINT64_MAX,
  type Warning,
} from "./result";

export const MAX_PRECISION_INPUT_LENGTH = 512;

export type ArithmeticRisk = "safe" | "unsafe-exact" | "corrupted" | "overflow-infinity";

export interface PrecisionInspection {
  input: string;
  exactBigInt: bigint;
  exactString: string;
  /** Demonstration-only JavaScript Number conversion result. */
  jsNumberDisplay: string;
  isFiniteNumber: boolean;
  isSafeInteger: boolean;
  isExactRepresentable: boolean;
  /** Exact integer represented by JS Number, or null if Infinity / -Infinity / NaN. */
  representedInteger: bigint | null;
  representedIntegerString: string | null;
  /** |exactBigInt - representedInteger|, or null if JS Number overflowed to Infinity. */
  absoluteError: bigint | null;
  absoluteErrorString: string | null;
  fitsUint64: boolean;
  risk: ArithmeticRisk;
  summary: string;
  furtherArithmeticNote: string;
}

export function inspectIntegerPrecision(rawInput: string): Result<PrecisionInspection> {
  if (rawInput.length > MAX_PRECISION_INPUT_LENGTH) {
    return err({
      code: "INPUT_TOO_LONG",
      field: "integer",
      message: `Input exceeds the maximum length of ${MAX_PRECISION_INPUT_LENGTH} characters.`,
    });
  }

  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return err({
      code: "EMPTY_INPUT",
      field: "integer",
      message: "Enter an integer to inspect its JavaScript Number representation.",
    });
  }

  const lower = trimmed.toLowerCase();
  if (
    lower === "nan" ||
    lower === "infinity" ||
    lower === "-infinity" ||
    lower === "+infinity"
  ) {
    return err({
      code: "NON_INTEGER_SPECIAL",
      field: "integer",
      message: `'${trimmed}' is not an integer. Precision Inspector evaluates exact integer strings against BigInt.`,
    });
  }

  if (/[eE]/.test(trimmed)) {
    return err({
      code: "EXPONENTIAL_NOT_SUPPORTED",
      field: "integer",
      message: "Exponential notation is not supported. Enter an exact integer string.",
    });
  }

  if (trimmed.includes(".")) {
    return err({
      code: "DECIMAL_NOT_SUPPORTED",
      field: "integer",
      message:
        "MVP Precision Inspector is scoped to integers only. Remove the decimal point to inspect integer precision.",
    });
  }

  if (!/^-?[0-9]+$/.test(trimmed)) {
    return err({
      code: "INVALID_INTEGER",
      field: "integer",
      message:
        "Input must be a valid base-10 integer (optional leading '-' and digits 0-9).",
    });
  }

  const exactBigInt = BigInt(trimmed);
  const exactString = exactBigInt.toString();
  const fitsUint64 = exactBigInt >= 0n && exactBigInt <= UINT64_MAX;

  // Intentional demonstration branch using JS Number; BigInt remains the exact reference.
  const jsNumber = Number(exactString);
  const warnings: Warning[] = [];

  if (!Number.isFinite(jsNumber) || Number.isNaN(jsNumber)) {
    warnings.push({
      code: "NUMBER_OVERFLOW_INFINITY",
      field: "integer",
      message:
        "Value overflows IEEE 754 double range (~1.797e308) and becomes Infinity in JavaScript Number.",
    });

    return ok(
      {
        input: trimmed,
        exactBigInt,
        exactString,
        jsNumberDisplay: String(jsNumber),
        isFiniteNumber: false,
        isSafeInteger: false,
        isExactRepresentable: false,
        representedInteger: null,
        representedIntegerString: null,
        absoluteError: null,
        absoluteErrorString: null,
        fitsUint64,
        risk: "overflow-infinity",
        summary: `JavaScript Number overflows to ${String(jsNumber)}; exact integer value is completely lost.`,
        furtherArithmeticNote:
          "Any arithmetic on Infinity produces Infinity or NaN. Always use BigInt or lossless decimal strings.",
      },
      warnings,
    );
  }

  // Safe because jsNumber is guaranteed finite and represents an exact integer in IEEE 754 above 2^52.
  const representedInteger = BigInt(jsNumber);
  const absoluteError =
    exactBigInt >= representedInteger
      ? exactBigInt - representedInteger
      : representedInteger - exactBigInt;
  const isExactRepresentable = absoluteError === 0n;
  const isSafeInteger =
    Number.isSafeInteger(jsNumber) &&
    isExactRepresentable &&
    exactBigInt >= MIN_SAFE_INTEGER_BIGINT &&
    exactBigInt <= MAX_SAFE_INTEGER_BIGINT;

  let risk: ArithmeticRisk;
  let summary: string;
  let furtherArithmeticNote: string;

  if (isSafeInteger) {
    risk = "safe";
    summary =
      "Safe integer: JavaScript Number represents this integer and adjacent integers (+1 / -1) without rounding.";
    furtherArithmeticNote =
      "Safe for representation, but summing or multiplying values can still cross 2^53 - 1 (9007199254740991). Use BigInt for Zano atomic amounts.";
  } else if (isExactRepresentable) {
    risk = "unsafe-exact";
    summary =
      "Exactly representable as a JS Number, but NOT a safe integer (Number.isSafeInteger is false).";
    furtherArithmeticNote =
      "Adjacent integers cannot be distinguished (for example, 9007199254740992 + 1 === 9007199254740992). Any further arithmetic silently corrupts results.";
    warnings.push({
      code: "UNSAFE_BUT_EXACT",
      field: "integer",
      message:
        "This integer happens to fall on an exact IEEE 754 double value, but it is outside Number.MAX_SAFE_INTEGER.",
    });
  } else {
    risk = "corrupted";
    summary = `Precision lost: JavaScript Number actually represents ${representedInteger.toString()} (absolute error: ${absoluteError.toString()}).`;
    furtherArithmeticNote =
      "Standard JSON.parse or Number() silently corrupts this amount before any arithmetic even happens. Parse losslessly into BigInt.";
    warnings.push({
      code: "PRECISION_LOSS",
      field: "integer",
      message: `JavaScript Number rounds this value by ${absoluteError.toString()}.`,
    });
  }

  return ok(
    {
      input: trimmed,
      exactBigInt,
      exactString,
      jsNumberDisplay: String(jsNumber),
      isFiniteNumber: true,
      isSafeInteger,
      isExactRepresentable,
      representedInteger,
      representedIntegerString: representedInteger.toString(),
      absoluteError,
      absoluteErrorString: absoluteError.toString(),
      fitsUint64,
      risk,
      summary,
      furtherArithmeticNote,
    },
    warnings,
  );
}
