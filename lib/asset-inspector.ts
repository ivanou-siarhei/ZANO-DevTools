import { isLosslessNumber, parse as parseLossless } from "lossless-json";
import { inspectJson } from "./json-inspector";
import { err, ok, type Result, UINT64_MAX, type Warning } from "./result";
import {
  formatAtomicAsDecimal,
  MAX_DECIMALS,
  MIN_DECIMALS,
  minUnitForDecimals,
} from "./units";

const HEX_64_REGEX = /^[0-9a-fA-F]{64}$/;
const HEX_66_REGEX = /^[0-9a-fA-F]{66}$/;

export interface AssetIdValidation {
  input: string;
  canonical: string;
  isCanonicalLowercase: boolean;
  disclaimer: string;
}

export function validateAssetId(raw: string): Result<AssetIdValidation> {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return err({
      code: "EMPTY_ASSET_ID",
      field: "asset_id",
      message: "Enter a 64-character hexadecimal Asset ID.",
    });
  }

  if (!HEX_64_REGEX.test(trimmed)) {
    return err({
      code: "INVALID_ASSET_ID_FORMAT",
      field: "asset_id",
      message: `Invalid Asset ID format (length ${trimmed.length}). Expected exactly 64 hexadecimal characters (0-9, a-f).`,
    });
  }

  const canonical = trimmed.toLowerCase();
  const warnings: Warning[] = [];
  if (canonical !== trimmed) {
    warnings.push({
      code: "NON_CANONICAL_CASE",
      field: "asset_id",
      message:
        "Asset ID contained uppercase hex characters; canonical form is lowercase.",
    });
  }

  return ok(
    {
      input: trimmed,
      canonical,
      isCanonicalLowercase: canonical === trimmed,
      disclaimer:
        "Format validation only. A valid 64-hex Asset ID does NOT prove the asset exists on-chain or is official.",
    },
    warnings,
  );
}

export type SupplyRatioStatus =
  "ok" | "unavailable-zero-max" | "unavailable-missing" | "anomaly-exceeds-max";

export interface AssetInspectionResult {
  sourceShape: "rpc-response" | "rpc-result" | "raw-descriptor";
  rpcStatus: string | null;
  assetId: string | null;
  ticker: string | null;
  fullName: string | null;
  metaInfo: string | null;
  owner: string | null;
  ownerEthPubKey: string | null;
  hiddenSupply: boolean | null;
  decimalPoint: number | null;
  minUnit: string | null;
  currentSupplyAtomic: string | null;
  currentSupplyHuman: string | null;
  maxSupplyAtomic: string | null;
  maxSupplyHuman: string | null;
  supplyRatioPercent: string | null;
  supplyRatioStatus: SupplyRatioStatus;
  extraFields: Array<{ key: string; rawValue: string }>;
  officialityDisclaimer: string;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return (
    typeof val === "object" &&
    val !== null &&
    !Array.isArray(val) &&
    !isLosslessNumber(val)
  );
}

function hasOwn(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function getOwn(obj: Record<string, unknown>, key: string): unknown {
  return hasOwn(obj, key) ? obj[key] : undefined;
}

/**
 * Formats (current / max) * 100 as an exact decimal percentage string using BigInt.
 * Dynamically scales precision so tiny non-zero ratios like 12_000_000 / 1_000_000_000_000_000
 * display "0.0000012%" instead of collapsing to "0.00%".
 */
export function formatExactSupplyRatioPercent(current: bigint, max: bigint): string {
  if (max <= 0n) {
    return "";
  }
  if (current === 0n) {
    return "0%";
  }

  // Exact value = (current * 100) / max
  const numerator = current * 100n;
  const intPart = numerator / max;
  let rem = numerator % max;

  if (rem === 0n) {
    return `${intPart.toString()}%`;
  }

  // Produce fractional digits until remainder is 0 or we have enough significant digits
  const maxFracDigits = 24;
  const significantTarget = 6;
  let fracDigits = "";
  let significantSeen = intPart > 0n ? intPart.toString().length : 0;

  for (let i = 0; i < maxFracDigits && rem > 0n; i += 1) {
    rem *= 10n;
    const digit = rem / max;
    rem = rem % max;
    fracDigits += digit.toString();
    if (digit > 0n || significantSeen > 0) {
      significantSeen += 1;
    }
    if (intPart === 0n && significantSeen >= significantTarget) {
      break;
    }
    if (intPart > 0n && fracDigits.length >= 6) {
      break;
    }
  }

  const trimmedFrac = fracDigits.replace(/0+$/, "");
  if (trimmedFrac.length === 0) {
    return `${intPart.toString()}%`;
  }
  return `${intPart.toString()}.${trimmedFrac}%`;
}

function extractExactUint(
  raw: unknown,
  fieldName: string,
  warnings: Warning[],
): { value: bigint | null; error?: string } {
  if (raw === undefined || raw === null) {
    return { value: null };
  }

  let lexeme: string | null = null;
  if (isLosslessNumber(raw)) {
    lexeme = raw.value;
  } else if (typeof raw === "string" && /^[0-9]+$/.test(raw.trim())) {
    lexeme = raw.trim();
    warnings.push({
      code: "STRING_ENCODED_SUPPLY",
      field: fieldName,
      message: `Field "${fieldName}" was provided as a string rather than a JSON integer; parsed losslessly.`,
    });
  } else {
    return {
      value: null,
      error: `Field "${fieldName}" is not a valid non-negative integer.`,
    };
  }

  if (!/^[0-9]+$/.test(lexeme)) {
    return {
      value: null,
      error: `Field "${fieldName}" ("${lexeme}") must be a non-negative base-10 integer.`,
    };
  }

  const big = BigInt(lexeme);
  if (big > UINT64_MAX) {
    warnings.push({
      code: "SUPPLY_EXCEEDS_UINT64",
      field: fieldName,
      message: `Field "${fieldName}" (${big.toString()}) exceeds uint64 max (${UINT64_MAX.toString()}).`,
    });
  }
  return { value: big };
}

function extractDecimalPoint(raw: unknown): { value: number | null; error?: string } {
  if (raw === undefined || raw === null) {
    return { value: null };
  }
  let lexeme: string | null = null;
  if (isLosslessNumber(raw)) {
    lexeme = raw.value;
  } else if (typeof raw === "number" && Number.isInteger(raw)) {
    lexeme = String(raw);
  } else {
    return { value: null, error: 'Field "decimal_point" must be an integer.' };
  }

  if (!/^[0-9]+$/.test(lexeme)) {
    return {
      value: null,
      error: `Field "decimal_point" ("${lexeme}") must be a non-negative integer.`,
    };
  }

  const num = Number(lexeme);
  if (!Number.isInteger(num) || num < MIN_DECIMALS || num > MAX_DECIMALS) {
    return {
      value: null,
      error: `Field "decimal_point" (${lexeme}) is outside the supported application range (${MIN_DECIMALS}..${MAX_DECIMALS}).`,
    };
  }
  return { value: num };
}

const KNOWN_DESCRIPTOR_KEYS = new Set([
  "asset_id",
  "ticker",
  "full_name",
  "meta_info",
  "owner",
  "owner_eth_pub_key",
  "hidden_supply",
  "decimal_point",
  "current_supply",
  "total_max_supply",
]);

export function inspectAssetDescriptorJson(
  rawJson: string,
): Result<AssetInspectionResult> {
  // Step 1: Enforce resource limits, strict JSON syntax, and duplicate-key / unsafe-int checks first
  const jsonCheck = inspectJson(rawJson);
  if (!jsonCheck.ok) {
    return err(jsonCheck.errors);
  }

  const warnings: Warning[] = [...jsonCheck.warnings];

  // Step 2: Lossless parse (never standard JSON.parse)
  let parsed: unknown;
  try {
    parsed = parseLossless(rawJson);
  } catch (e) {
    return err({
      code: "LOSSLESS_PARSE_FAILED",
      field: "json",
      message: e instanceof Error ? e.message : "Failed to parse JSON losslessly.",
    });
  }

  if (!isPlainRecord(parsed)) {
    return err({
      code: "EXPECTED_JSON_OBJECT",
      field: "json",
      message:
        "Expected a JSON object containing a Zano asset_descriptor or get_asset_info response.",
    });
  }

  // Reject Zano Asset Studio draft JSON explicitly (SPEC 1.4)
  if (
    hasOwn(parsed, "allocations") ||
    hasOwn(parsed, "draftVersion") ||
    hasOwn(parsed, "studioVersion")
  ) {
    return err({
      code: "STUDIO_DRAFT_NOT_SUPPORTED",
      field: "json",
      message:
        "Detected a Zano Asset Studio draft JSON. Asset Inspector only accepts raw Zano asset_descriptor or get_asset_info JSON.",
    });
  }

  let sourceShape: AssetInspectionResult["sourceShape"] = "raw-descriptor";
  let rpcStatus: string | null = null;
  let descriptorObj: Record<string, unknown> | null = null;

  const resultField = getOwn(parsed, "result");
  const topDescriptor = getOwn(parsed, "asset_descriptor");

  if (
    isPlainRecord(resultField) &&
    isPlainRecord(getOwn(resultField, "asset_descriptor"))
  ) {
    sourceShape = "rpc-response";
    const statusVal = getOwn(resultField, "status");
    rpcStatus = typeof statusVal === "string" ? statusVal : null;
    descriptorObj = getOwn(resultField, "asset_descriptor") as Record<string, unknown>;
  } else if (isPlainRecord(topDescriptor)) {
    sourceShape = "rpc-result";
    const statusVal = getOwn(parsed, "status");
    rpcStatus = typeof statusVal === "string" ? statusVal : null;
    descriptorObj = topDescriptor;
  } else {
    // Check if it looks like a raw descriptor (has at least one core descriptor field)
    const hasCoreField =
      hasOwn(parsed, "total_max_supply") ||
      hasOwn(parsed, "current_supply") ||
      hasOwn(parsed, "decimal_point") ||
      hasOwn(parsed, "ticker") ||
      hasOwn(parsed, "full_name");

    if (!hasCoreField) {
      return err({
        code: "NOT_AN_ASSET_DESCRIPTOR",
        field: "json",
        message:
          "JSON object does not contain a Zano asset_descriptor or recognized descriptor fields (total_max_supply, current_supply, decimal_point, ticker, full_name).",
      });
    }
    descriptorObj = parsed;
  }

  const rawAssetId = getOwn(descriptorObj, "asset_id");
  let assetId: string | null = null;
  if (typeof rawAssetId === "string" && rawAssetId.trim().length > 0) {
    const idCheck = validateAssetId(rawAssetId);
    if (idCheck.ok) {
      assetId = idCheck.value.canonical;
      warnings.push(...idCheck.warnings);
    } else {
      warnings.push({
        code: "INVALID_DESCRIPTOR_ASSET_ID",
        field: "asset_id",
        message: idCheck.errors[0]?.message ?? "Invalid asset_id field.",
      });
    }
  }

  const rawTicker = getOwn(descriptorObj, "ticker");
  const ticker = typeof rawTicker === "string" ? rawTicker : null;
  if (rawTicker !== undefined && typeof rawTicker !== "string") {
    warnings.push({
      code: "INVALID_TICKER_TYPE",
      field: "ticker",
      message: 'Field "ticker" is present but not a string; ignored.',
    });
  }

  const rawFullName = getOwn(descriptorObj, "full_name");
  const fullName = typeof rawFullName === "string" ? rawFullName : null;
  if (rawFullName !== undefined && typeof rawFullName !== "string") {
    warnings.push({
      code: "INVALID_FULL_NAME_TYPE",
      field: "full_name",
      message: 'Field "full_name" is present but not a string; ignored.',
    });
  }

  const rawMetaInfo = getOwn(descriptorObj, "meta_info");
  const metaInfo = typeof rawMetaInfo === "string" ? rawMetaInfo : null;

  const rawOwner = getOwn(descriptorObj, "owner");
  let owner: string | null = null;
  if (typeof rawOwner === "string") {
    owner = rawOwner;
    if (rawOwner.length > 0 && !HEX_64_REGEX.test(rawOwner)) {
      warnings.push({
        code: "UNEXPECTED_OWNER_FORMAT",
        field: "owner",
        message: 'Field "owner" is not a 64-character hex public key.',
      });
    }
  }

  const rawEthOwner = getOwn(descriptorObj, "owner_eth_pub_key");
  let ownerEthPubKey: string | null = null;
  if (typeof rawEthOwner === "string" && rawEthOwner.length > 0) {
    ownerEthPubKey = rawEthOwner;
    if (!HEX_66_REGEX.test(rawEthOwner)) {
      warnings.push({
        code: "UNEXPECTED_ETH_OWNER_FORMAT",
        field: "owner_eth_pub_key",
        message:
          'Field "owner_eth_pub_key" is expected to be 33 bytes (66 hex chars) when present.',
      });
    }
  }

  const rawHiddenSupply = getOwn(descriptorObj, "hidden_supply");
  const hiddenSupply = typeof rawHiddenSupply === "boolean" ? rawHiddenSupply : null;
  if (hiddenSupply === true) {
    warnings.push({
      code: "HIDDEN_SUPPLY_FLAG",
      field: "hidden_supply",
      message:
        'Descriptor sets hidden_supply=true. In hyle-team/zano v2.2.3.609 this field is reserved ("for future use"), and supply figures may be hidden or unavailable.',
    });
  }

  const decCheck = extractDecimalPoint(getOwn(descriptorObj, "decimal_point"));
  if (decCheck.error) {
    warnings.push({
      code: "INVALID_DECIMAL_POINT",
      field: "decimal_point",
      message: decCheck.error,
    });
  }
  const decimalPoint = decCheck.value;

  const currentCheck = extractExactUint(
    getOwn(descriptorObj, "current_supply"),
    "current_supply",
    warnings,
  );
  if (currentCheck.error) {
    warnings.push({
      code: "INVALID_CURRENT_SUPPLY",
      field: "current_supply",
      message: currentCheck.error,
    });
  }

  const maxCheck = extractExactUint(
    getOwn(descriptorObj, "total_max_supply"),
    "total_max_supply",
    warnings,
  );
  if (maxCheck.error) {
    warnings.push({
      code: "INVALID_MAX_SUPPLY",
      field: "total_max_supply",
      message: maxCheck.error,
    });
  }

  const currentSupply = currentCheck.value;
  const maxSupply = maxCheck.value;

  const minUnit = decimalPoint !== null ? minUnitForDecimals(decimalPoint) : null;
  const currentSupplyHuman =
    currentSupply !== null && decimalPoint !== null
      ? formatAtomicAsDecimal(currentSupply, decimalPoint, { trimTrailingZeros: true })
      : null;
  const maxSupplyHuman =
    maxSupply !== null && decimalPoint !== null
      ? formatAtomicAsDecimal(maxSupply, decimalPoint, { trimTrailingZeros: true })
      : null;

  let supplyRatioPercent: string | null = null;
  let supplyRatioStatus: SupplyRatioStatus = "unavailable-missing";

  if (currentSupply !== null && maxSupply !== null) {
    if (maxSupply === 0n) {
      supplyRatioStatus = "unavailable-zero-max";
      supplyRatioPercent = null;
      warnings.push({
        code: "MAX_SUPPLY_ZERO",
        field: "total_max_supply",
        message:
          "total_max_supply is 0 — supply ratio is unavailable (division by zero avoided).",
      });
    } else if (currentSupply > maxSupply) {
      supplyRatioStatus = "anomaly-exceeds-max";
      supplyRatioPercent = formatExactSupplyRatioPercent(currentSupply, maxSupply);
      warnings.push({
        code: "SUPPLY_ANOMALY_EXCEEDS_MAX",
        field: "current_supply",
        message: `Anomaly: current_supply (${currentSupply.toString()}) exceeds total_max_supply (${maxSupply.toString()}). Reported as-is without modification.`,
      });
    } else {
      supplyRatioStatus = "ok";
      supplyRatioPercent = formatExactSupplyRatioPercent(currentSupply, maxSupply);
    }
  }

  const extraFields: Array<{ key: string; rawValue: string }> = [];
  for (const key of Object.keys(descriptorObj)) {
    if (!KNOWN_DESCRIPTOR_KEYS.has(key)) {
      const val = getOwn(descriptorObj, key);
      const rawValue = isLosslessNumber(val)
        ? val.value
        : typeof val === "string"
          ? val
          : String(val);
      extraFields.push({ key, rawValue });
    }
  }

  return ok(
    {
      sourceShape,
      rpcStatus,
      assetId,
      ticker,
      fullName,
      metaInfo,
      owner,
      ownerEthPubKey,
      hiddenSupply,
      decimalPoint,
      minUnit,
      currentSupplyAtomic: currentSupply !== null ? currentSupply.toString() : null,
      currentSupplyHuman,
      maxSupplyAtomic: maxSupply !== null ? maxSupply.toString() : null,
      maxSupplyHuman,
      supplyRatioPercent,
      supplyRatioStatus,
      extraFields,
      officialityDisclaimer:
        "Metadata fields (ticker, full_name, meta_info) are inert text. Ticker name or valid Asset ID format never proves an asset is official.",
    },
    warnings,
  );
}
