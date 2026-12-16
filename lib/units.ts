import { err, ok, type Result, UINT64_MAX, type Warning } from "./result";

export const MAX_UNIT_INPUT_LENGTH = 128;
export const MIN_DECIMALS = 0;
export const MAX_DECIMALS = 36;

export interface UnitPreset {
  id: "zano" | "fusd";
  label: string;
  ticker: string;
  decimals: number;
  sourceNote: string;
}

/**
 * Verified presets from Stage 0:
 * - ZANO: CURRENCY_DISPLAY_DECIMAL_POINT = 12 (hyle-team/zano v2.2.3.609, src/currency_core/currency_config.h)
 * - fUSD: decimal_point = 4 (https://api.zano.org/assets_whitelist.json, Freedom Dollar)
 */
export const UNIT_PRESETS: readonly UnitPreset[] = [
  {
    id: "zano",
    label: "ZANO (12 decimals)",
    ticker: "ZANO",
    decimals: 12,
    sourceNote: "Verified in hyle-team/zano v2.2.3.609 (currency_config.h)",
  },
  {
    id: "fusd",
    label: "fUSD (4 decimals)",
    ticker: "fUSD",
    decimals: 4,
    sourceNote: "Verified in api.zano.org/assets_whitelist.json (Freedom Dollar)",
  },
] as const;

export interface ConversionOptions {
  decimals: number;
  uint64Mode?: boolean;
}

export interface HumanToAtomicOutput {
  direction: "human-to-atomic";
  humanInput: string;
  normalizedHuman: string;
  atomic: bigint;
  atomicString: string;
  decimals: number;
  uint64Mode: boolean;
  minUnit: string;
  maxRepresentableHuman: string | null;
  maxRepresentableAtomic: string | null;
}

export interface AtomicToHumanOutput {
  direction: "atomic-to-human";
  atomicInput: string;
  atomic: bigint;
  atomicString: string;
  human: string;
  humanFixed: string;
  decimals: number;
  uint64Mode: boolean;
  minUnit: string;
  maxRepresentableHuman: string | null;
  maxRepresentableAtomic: string | null;
}

export function validateDecimals(decimals: number): Result<number> {
  if (!Number.isInteger(decimals) || decimals < MIN_DECIMALS || decimals > MAX_DECIMALS) {
    return err({
      code: "INVALID_DECIMALS",
      field: "decimals",
      message: `Decimals must be an integer between ${MIN_DECIMALS} and ${MAX_DECIMALS} (application limit, not a protocol rule).`,
    });
  }
  return ok(decimals);
}

export function minUnitForDecimals(decimals: number): string {
  if (decimals === 0) {
    return "1";
  }
  return `0.${"0".repeat(decimals - 1)}1`;
}

export function formatAtomicAsDecimal(
  atomic: bigint,
  decimals: number,
  options?: { trimTrailingZeros?: boolean },
): string {
  const trimTrailingZeros = options?.trimTrailingZeros ?? true;
  const negative = atomic < 0n;
  const abs = negative ? -atomic : atomic;
  const prefix = negative ? "-" : "";

  if (decimals === 0) {
    return `${prefix}${abs.toString()}`;
  }

  const scale = 10n ** BigInt(decimals);
  const integerPart = abs / scale;
  const remainder = abs % scale;
  const paddedFraction = remainder.toString().padStart(decimals, "0");

  if (!trimTrailingZeros) {
    return `${prefix}${integerPart.toString()}.${paddedFraction}`;
  }

  const trimmedFraction = paddedFraction.replace(/0+$/, "");
  if (trimmedFraction.length === 0) {
    return `${prefix}${integerPart.toString()}`;
  }

  return `${prefix}${integerPart.toString()}.${trimmedFraction}`;
}

export function maxRepresentableForDecimals(
  decimals: number,
  uint64Mode: boolean,
): { human: string | null; atomic: string | null } {
  if (!uint64Mode) {
    return { human: null, atomic: null };
  }
  return {
    human: formatAtomicAsDecimal(UINT64_MAX, decimals, { trimTrailingZeros: true }),
    atomic: UINT64_MAX.toString(),
  };
}

function validateCommonAmountString(raw: string): Result<string> {
  if (raw.length > MAX_UNIT_INPUT_LENGTH) {
    return err({
      code: "INPUT_TOO_LONG",
      field: "amount",
      message: `Input exceeds the maximum length of ${MAX_UNIT_INPUT_LENGTH} characters.`,
    });
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return err({
      code: "EMPTY_INPUT",
      field: "amount",
      message: "Enter a non-negative numeric string.",
    });
  }

  if (/[eE]/.test(trimmed)) {
    return err({
      code: "EXPONENTIAL_NOT_ALLOWED",
      field: "amount",
      message:
        "Exponential notation (e/E) is not allowed. Enter an exact decimal string.",
    });
  }

  if (trimmed.startsWith("-")) {
    return err({
      code: "NEGATIVE_NOT_ALLOWED",
      field: "amount",
      message: "Negative amounts are not allowed.",
    });
  }

  if (trimmed.startsWith("+")) {
    return err({
      code: "PLUS_SIGN_NOT_ALLOWED",
      field: "amount",
      message: "Leading '+' sign is not allowed. Enter unsigned digits only.",
    });
  }

  if (/[,_\s]/.test(trimmed)) {
    return err({
      code: "AMBIGUOUS_SEPARATOR",
      field: "amount",
      message:
        "Ambiguous separators (commas, underscores, or internal spaces) are not allowed. Use '.' as the decimal separator.",
    });
  }

  return ok(trimmed);
}

export function humanToAtomic(
  rawAmount: string,
  options: ConversionOptions,
): Result<HumanToAtomicOutput> {
  const decimalsCheck = validateDecimals(options.decimals);
  if (!decimalsCheck.ok) {
    return decimalsCheck;
  }
  const decimals = decimalsCheck.value;
  const uint64Mode = options.uint64Mode ?? true;

  const common = validateCommonAmountString(rawAmount);
  if (!common.ok) {
    return common;
  }
  const trimmed = common.value;

  const parts = trimmed.split(".");
  if (parts.length > 2) {
    return err({
      code: "MULTIPLE_DECIMAL_POINTS",
      field: "amount",
      message: "Amount contains more than one decimal point.",
    });
  }

  const intPartRaw = parts[0] ?? "";
  const fracPartRaw = parts[1];

  if (intPartRaw.length === 0 || !/^[0-9]+$/.test(intPartRaw)) {
    return err({
      code: "INVALID_HUMAN_FORMAT",
      field: "amount",
      message:
        "Invalid decimal format. Provide digits before '.' (e.g. '0.5' instead of '.5').",
    });
  }

  if (fracPartRaw !== undefined) {
    if (fracPartRaw.length === 0 || !/^[0-9]+$/.test(fracPartRaw)) {
      return err({
        code: "INVALID_FRACTION_FORMAT",
        field: "amount",
        message: "Invalid fractional digits after '.'. Provide digits only.",
      });
    }
    if (fracPartRaw.length > decimals) {
      return err({
        code: "EXCESS_PRECISION",
        field: "amount",
        message: `Too many fractional digits (${fracPartRaw.length}) for precision ${decimals}.`,
      });
    }
  }

  const fracPart = fracPartRaw ?? "";
  const scale = 10n ** BigInt(decimals);
  const integerBigInt = BigInt(intPartRaw);
  const paddedFraction = decimals === 0 ? 0n : BigInt(fracPart.padEnd(decimals, "0"));
  const atomic = integerBigInt * scale + paddedFraction;

  if (uint64Mode && atomic > UINT64_MAX) {
    return err({
      code: "UINT64_OVERFLOW",
      field: "amount",
      message: `Resulting atomic amount (${atomic.toString()}) exceeds uint64 maximum (${UINT64_MAX.toString()}).`,
    });
  }

  const warnings: Warning[] = [];
  if (!uint64Mode && atomic > UINT64_MAX) {
    warnings.push({
      code: "EXCEEDS_UINT64",
      field: "amount",
      message: `Atomic value exceeds uint64 maximum (${UINT64_MAX.toString()}). uint64 mode is currently disabled.`,
    });
  }

  const maxRep = maxRepresentableForDecimals(decimals, uint64Mode);

  return ok(
    {
      direction: "human-to-atomic",
      humanInput: trimmed,
      normalizedHuman: formatAtomicAsDecimal(atomic, decimals, {
        trimTrailingZeros: true,
      }),
      atomic,
      atomicString: atomic.toString(),
      decimals,
      uint64Mode,
      minUnit: minUnitForDecimals(decimals),
      maxRepresentableHuman: maxRep.human,
      maxRepresentableAtomic: maxRep.atomic,
    },
    warnings,
  );
}

export function atomicToHuman(
  rawAtomic: string,
  options: ConversionOptions,
): Result<AtomicToHumanOutput> {
  const decimalsCheck = validateDecimals(options.decimals);
  if (!decimalsCheck.ok) {
    return decimalsCheck;
  }
  const decimals = decimalsCheck.value;
  const uint64Mode = options.uint64Mode ?? true;

  const common = validateCommonAmountString(rawAtomic);
  if (!common.ok) {
    return common;
  }
  const trimmed = common.value;

  if (trimmed.includes(".")) {
    return err({
      code: "ATOMIC_MUST_BE_INTEGER",
      field: "amount",
      message: "Atomic units must be a non-negative integer without a decimal point.",
    });
  }

  if (!/^[0-9]+$/.test(trimmed)) {
    return err({
      code: "INVALID_ATOMIC_FORMAT",
      field: "amount",
      message: "Atomic units must contain ASCII digits (0-9) only.",
    });
  }

  const atomic = BigInt(trimmed);

  if (uint64Mode && atomic > UINT64_MAX) {
    return err({
      code: "UINT64_OVERFLOW",
      field: "amount",
      message: `Atomic amount (${atomic.toString()}) exceeds uint64 maximum (${UINT64_MAX.toString()}).`,
    });
  }

  const warnings: Warning[] = [];
  if (!uint64Mode && atomic > UINT64_MAX) {
    warnings.push({
      code: "EXCEEDS_UINT64",
      field: "amount",
      message: `Atomic value exceeds uint64 maximum (${UINT64_MAX.toString()}). uint64 mode is currently disabled.`,
    });
  }

  const maxRep = maxRepresentableForDecimals(decimals, uint64Mode);

  return ok(
    {
      direction: "atomic-to-human",
      atomicInput: trimmed,
      atomic,
      atomicString: atomic.toString(),
      human: formatAtomicAsDecimal(atomic, decimals, { trimTrailingZeros: true }),
      humanFixed: formatAtomicAsDecimal(atomic, decimals, { trimTrailingZeros: false }),
      decimals,
      uint64Mode,
      minUnit: minUnitForDecimals(decimals),
      maxRepresentableHuman: maxRep.human,
      maxRepresentableAtomic: maxRep.atomic,
    },
    warnings,
  );
}
