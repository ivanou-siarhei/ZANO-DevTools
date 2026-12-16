import { validateAssetId } from "./asset-inspector";
import { err, ok, type Result, UINT64_MAX, type Warning } from "./result";

export const PINNED_ZANO_RELEASE = {
  repo: "hyle-team/zano",
  tag: "2.2.3.609",
  commit: "2ae520cb6959302d47d43b0f413e383ef41e7c09",
  sourceFile: "src/rpc/core_rpc_server_commands_defs.h",
} as const;

export const DEFAULT_MAINNET_RPC_ENDPOINT = "http://127.0.0.1:11211/json_rpc";
export const DEFAULT_TESTNET_RPC_ENDPOINT = "http://127.0.0.1:12111/json_rpc";

export const RPC_UI_LIMITS = {
  assetsListMaxCount: 100,
  assetsListMinCount: 1,
  assetsListMaxOffset: 1_000_000,
} as const;

export type RpcMethodId =
  | "getinfo"
  | "getlastblockheader"
  | "getblockheaderbyheight"
  | "get_asset_info"
  | "get_assets_list";

export interface RpcTemplateMeta {
  id: RpcMethodId;
  title: string;
  description: string;
  docsUrl: string;
  sourceLines: string;
  defaultParams: Record<string, string>;
}

export const RPC_TEMPLATES: readonly RpcTemplateMeta[] = [
  {
    id: "getinfo",
    title: "getinfo",
    description:
      "Retrieves daemon state and optional statistics selected by a uint64 flags bitmask (0 = base always-computed fields).",
    docsUrl: "https://docs.zano.org/docs/build/rpc-api/daemon-rpc-api/getinfo/",
    sourceLines: "core_rpc_server_commands_defs.h:1043-1079",
    defaultParams: { flags: "0" },
  },
  {
    id: "getlastblockheader",
    title: "getlastblockheader",
    description: "Returns the block header of the most recent block on the local daemon.",
    docsUrl:
      "https://docs.zano.org/docs/build/rpc-api/daemon-rpc-api/getlastblockheader/",
    sourceLines: "core_rpc_server_commands_defs.h:1390-1404",
    defaultParams: {},
  },
  {
    id: "getblockheaderbyheight",
    title: "getblockheaderbyheight",
    description: "Retrieves the block header for a specific non-negative block height.",
    docsUrl:
      "https://docs.zano.org/docs/build/rpc-api/develop/daemon-rpc-api/getblockheaderbyheight/",
    sourceLines: "core_rpc_server_commands_defs.h:1437-1452",
    defaultParams: { height: "2555000" },
  },
  {
    id: "get_asset_info",
    title: "get_asset_info",
    description: "Returns the asset_descriptor for a given 64-hex Confidential Asset ID.",
    docsUrl: "https://docs.zano.org/docs/build/rpc-api/daemon-rpc-api/get_asset_info/",
    sourceLines: "core_rpc_server_commands_defs.h:127-153",
    defaultParams: {
      asset_id: "86143388bd056a8f0bab669f78f14873fac8e2dd8d57898cdb725a2d5e2e4f8f",
    },
  },
  {
    id: "get_assets_list",
    title: "get_assets_list",
    description:
      "Lists registered Confidential Assets with bounded offset and count (UI limits: count 1–100, offset 0–1,000,000).",
    docsUrl: "https://docs.zano.org/docs/build/rpc-api/daemon-rpc-api/get_assets_list/",
    sourceLines: "core_rpc_server_commands_defs.h:155-176",
    defaultParams: { offset: "0", count: "20" },
  },
] as const;

export const ALLOWED_RPC_METHODS = new Set<string>(RPC_TEMPLATES.map((t) => t.id));

export interface BuiltRpcRequest {
  method: RpcMethodId;
  endpoint: string;
  /** Exact JSON-RPC 2.0 body (pretty-printed, lossless uint64 integers). */
  bodyPretty: string;
  /** Exact compact JSON-RPC 2.0 body (single line, lossless uint64 integers). */
  bodyCompact: string;
  /** Validated normalized parameters as strings for display/codegen. */
  normalizedParams: Record<string, string>;
  pinnedRelease: typeof PINNED_ZANO_RELEASE;
}

function parseUint64Param(
  raw: string | undefined,
  field: string,
  bounds?: { min?: bigint; max?: bigint; limitNote?: string },
): Result<bigint> {
  const trimmed = (raw ?? "").trim();
  if (!/^[0-9]+$/.test(trimmed)) {
    return err({
      code: "INVALID_UINT_PARAM",
      field,
      message: `Parameter "${field}" must be a non-negative base-10 integer.`,
    });
  }
  const value = BigInt(trimmed);
  const min = bounds?.min ?? 0n;
  const max = bounds?.max ?? UINT64_MAX;
  if (value < min || value > max) {
    const suffix = bounds?.limitNote ? ` (${bounds.limitNote})` : "";
    return err({
      code: "PARAM_OUT_OF_RANGE",
      field,
      message: `Parameter "${field}" must be between ${min.toString()} and ${max.toString()}${suffix}.`,
    });
  }
  return ok(value);
}

export function validateLocalEndpoint(rawEndpoint: string): Result<string> {
  const trimmed = rawEndpoint.trim();
  if (trimmed.length === 0) {
    return ok(DEFAULT_MAINNET_RPC_ENDPOINT);
  }
  if (/[\r\n\0]/.test(trimmed)) {
    return err({
      code: "INVALID_ENDPOINT",
      field: "endpoint",
      message: "Endpoint URL cannot contain control characters or newlines.",
    });
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return err({
      code: "INVALID_ENDPOINT",
      field: "endpoint",
      message:
        "Endpoint must be a valid HTTP or HTTPS URL (e.g. http://127.0.0.1:11211/json_rpc).",
    });
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return err({
      code: "UNSUPPORTED_ENDPOINT_SCHEME",
      field: "endpoint",
      message: "Endpoint scheme must be http: or https:.",
    });
  }

  if (parsed.username !== "" || parsed.password !== "") {
    return err({
      code: "CREDENTIALS_NOT_ALLOWED",
      field: "endpoint",
      message: "Credentials in the RPC endpoint URL are not allowed.",
    });
  }

  const warnings: Warning[] = [];
  const host = parsed.hostname.toLowerCase();
  if (host !== "127.0.0.1" && host !== "localhost" && host !== "::1") {
    warnings.push({
      code: "NON_LOCAL_ENDPOINT",
      field: "endpoint",
      message:
        "Endpoint is not a loopback address. DevTools never executes requests; verify host security before running generated examples.",
    });
  }

  return ok(parsed.toString(), warnings);
}

function buildJsonRpcEnvelope(
  method: RpcMethodId,
  paramsEntries: Array<{ key: string; rawJsonValue: string }>,
): { pretty: string; compact: string } {
  if (paramsEntries.length === 0) {
    const compact = `{"jsonrpc":"2.0","id":"0","method":${JSON.stringify(method)},"params":{}}`;
    const pretty = `{\n  "jsonrpc": "2.0",\n  "id": "0",\n  "method": ${JSON.stringify(method)},\n  "params": {}\n}`;
    return { pretty, compact };
  }

  const compactParams = paramsEntries
    .map((e) => `${JSON.stringify(e.key)}:${e.rawJsonValue}`)
    .join(",");
  const prettyParams = paramsEntries
    .map((e) => `    ${JSON.stringify(e.key)}: ${e.rawJsonValue}`)
    .join(",\n");

  const compact = `{"jsonrpc":"2.0","id":"0","method":${JSON.stringify(method)},"params":{${compactParams}}}`;
  const pretty = `{\n  "jsonrpc": "2.0",\n  "id": "0",\n  "method": ${JSON.stringify(method)},\n  "params": {\n${prettyParams}\n  }\n}`;
  return { pretty, compact };
}

export function buildRpcRequest(input: {
  method: string;
  params?: Record<string, string>;
  endpoint?: string;
}): Result<BuiltRpcRequest> {
  if (!ALLOWED_RPC_METHODS.has(input.method)) {
    return err({
      code: "UNKNOWN_RPC_METHOD",
      field: "method",
      message: `Method "${input.method}" is not in the read-only daemon template allowlist. Wallet, admin, signing, transfer, and arbitrary RPC methods are intentionally unsupported.`,
    });
  }

  const endpointCheck = validateLocalEndpoint(
    input.endpoint ?? DEFAULT_MAINNET_RPC_ENDPOINT,
  );
  if (!endpointCheck.ok) {
    return endpointCheck;
  }

  const method = input.method as RpcMethodId;
  const rawParams = input.params ?? {};
  const warnings: Warning[] = [...endpointCheck.warnings];
  const entries: Array<{ key: string; rawJsonValue: string }> = [];
  const normalizedParams: Record<string, string> = {};

  switch (method) {
    case "getinfo": {
      const flagsRes = parseUint64Param(rawParams.flags ?? "0", "flags");
      if (!flagsRes.ok) return flagsRes;
      const val = flagsRes.value.toString();
      entries.push({ key: "flags", rawJsonValue: val });
      normalizedParams.flags = val;
      break;
    }
    case "getlastblockheader": {
      // No parameters required
      break;
    }
    case "getblockheaderbyheight": {
      const heightRes = parseUint64Param(rawParams.height ?? "2555000", "height");
      if (!heightRes.ok) return heightRes;
      const val = heightRes.value.toString();
      entries.push({ key: "height", rawJsonValue: val });
      normalizedParams.height = val;
      break;
    }
    case "get_asset_info": {
      const idRes = validateAssetId(rawParams.asset_id ?? "");
      if (!idRes.ok) return idRes;
      warnings.push(...idRes.warnings);
      entries.push({
        key: "asset_id",
        rawJsonValue: JSON.stringify(idRes.value.canonical),
      });
      normalizedParams.asset_id = idRes.value.canonical;
      break;
    }
    case "get_assets_list": {
      const offsetRes = parseUint64Param(rawParams.offset ?? "0", "offset", {
        min: 0n,
        max: BigInt(RPC_UI_LIMITS.assetsListMaxOffset),
        limitNote: "UI limit, not a protocol rule",
      });
      if (!offsetRes.ok) return offsetRes;

      const countRes = parseUint64Param(rawParams.count ?? "20", "count", {
        min: BigInt(RPC_UI_LIMITS.assetsListMinCount),
        max: BigInt(RPC_UI_LIMITS.assetsListMaxCount),
        limitNote: "UI limit, not a protocol rule",
      });
      if (!countRes.ok) return countRes;

      const offsetStr = offsetRes.value.toString();
      const countStr = countRes.value.toString();
      entries.push({ key: "offset", rawJsonValue: offsetStr });
      entries.push({ key: "count", rawJsonValue: countStr });
      normalizedParams.offset = offsetStr;
      normalizedParams.count = countStr;
      break;
    }
  }

  const { pretty, compact } = buildJsonRpcEnvelope(method, entries);

  return ok(
    {
      method,
      endpoint: endpointCheck.value,
      bodyPretty: pretty,
      bodyCompact: compact,
      normalizedParams,
      pinnedRelease: PINNED_ZANO_RELEASE,
    },
    warnings,
  );
}
