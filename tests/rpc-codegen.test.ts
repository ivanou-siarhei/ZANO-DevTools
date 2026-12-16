import { execFileSync } from "node:child_process";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
  generateCodeExamples,
  quotePosixSingle,
  quotePowerShellSingle,
} from "@/lib/codegen";
import {
  buildRpcRequest,
  DEFAULT_MAINNET_RPC_ENDPOINT,
  RPC_TEMPLATES,
} from "@/lib/rpc-templates";
import { inspectJson } from "@/lib/json-inspector";
import { UINT64_MAX_STR } from "@/lib/result";

describe("RPC Request Builder & Code Examples (lib/rpc-templates.ts, lib/codegen.ts)", () => {
  it("builds valid lossless JSON-RPC bodies for all 5 read-only templates", () => {
    for (const tpl of RPC_TEMPLATES) {
      const res = buildRpcRequest({
        method: tpl.id,
        params: tpl.defaultParams,
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        const jsonCheck = inspectJson(res.value.bodyPretty);
        expect(jsonCheck.ok).toBe(true);
        expect(res.value.bodyCompact).toContain(`"method":"${tpl.id}"`);
        expect(res.value.endpoint).toBe(DEFAULT_MAINNET_RPC_ENDPOINT);
      }
    }
  });

  it("preserves exact uint64 values (e.g. getinfo flags = uint64 max) in JSON-RPC body", () => {
    const res = buildRpcRequest({
      method: "getinfo",
      params: { flags: UINT64_MAX_STR },
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.bodyCompact).toContain(`"flags":${UINT64_MAX_STR}`);
    }
  });

  it("rejects unknown, wallet, admin, signing, and arbitrary RPC methods", () => {
    for (const forbidden of [
      "transfer",
      "deploy_asset",
      "emit_asset",
      "burn_asset",
      "getbalance",
      "stop_daemon",
      "arbitrary_method",
    ]) {
      const res = buildRpcRequest({ method: forbidden });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors[0]?.code).toBe("UNKNOWN_RPC_METHOD");
      }
    }
  });

  it("enforces get_assets_list UI limits and rejects credentials in endpoint URL", () => {
    expect(
      buildRpcRequest({
        method: "get_assets_list",
        params: { offset: "0", count: "101" },
      }).ok,
    ).toBe(false);

    expect(
      buildRpcRequest({
        method: "getinfo",
        endpoint: "http://user:pass@127.0.0.1:11211/json_rpc",
      }).ok,
    ).toBe(false);
  });

  it("prevents command injection via parameter validation and safe quoting", () => {
    // Injection attempt in asset_id is rejected by 64-hex validation
    const injParam = buildRpcRequest({
      method: "get_asset_info",
      params: { asset_id: "'; rm -rf / #" },
    });
    expect(injParam.ok).toBe(false);

    // Even if an endpoint contains quotes or shell metacharacters in path, quoting keeps it inert data
    const trickyEndpoint = "http://127.0.0.1:11211/json_rpc?x='$(whoami)'";
    const req = buildRpcRequest({
      method: "getlastblockheader",
      endpoint: trickyEndpoint,
    });
    expect(req.ok).toBe(true);
    if (req.ok) {
      const code = generateCodeExamples(req.value);
      expect(code.curl).not.toContain("--insecure");
      expect(code.curl).not.toContain(" -k ");
      expect(code.powershell).not.toContain("-SkipCertificateCheck");
      const tsCodeOnly = code.typescript
        .split("\n")
        .filter((line) => !line.trim().startsWith("//"))
        .join("\n");
      expect(tsCodeOnly).toContain("response.text()");
      expect(tsCodeOnly).toContain("parseLossless");
      expect(tsCodeOnly).not.toContain("response.json()");
      expect(code.python).toContain("parse_float=Decimal");
      expect(code.notice).toContain("Read-only example");
      expect(code.notice).toContain("Not executed by DevTools");
    }

    expect(quotePosixSingle("a'b$(id)")).toBe("'a'\\''b$(id)'");
    expect(quotePowerShellSingle("a'b$(id)")).toBe("'a''b$(id)'");
  });

  it("generates syntactically valid TypeScript and Python code without external RPC", () => {
    const req = buildRpcRequest({
      method: "get_asset_info",
      params: {
        asset_id: "86143388bd056a8f0bab669f78f14873fac8e2dd8d57898cdb725a2d5e2e4f8f",
      },
    });
    expect(req.ok).toBe(true);
    if (!req.ok) return;

    const examples = generateCodeExamples(req.value);

    // Check TypeScript syntax with TypeScript compiler API
    const tsResult = ts.transpileModule(examples.typescript, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
      },
      reportDiagnostics: true,
    });
    expect(tsResult.diagnostics ?? []).toHaveLength(0);

    // Check Python syntax with python3 AST parser (no execution)
    execFileSync("python3", ["-c", "import ast, sys; ast.parse(sys.stdin.read())"], {
      input: examples.python,
      stdio: ["pipe", "pipe", "pipe"],
    });
  });
});
