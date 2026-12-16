"use client";

import { useMemo, useState } from "react";
import { CopyButton } from "./CopyButton";
import { StatusBanner } from "./StatusBanner";
import styles from "./ToolPrimitives.module.scss";
import { generateCodeExamples } from "@/lib/codegen";
import {
  buildRpcRequest,
  DEFAULT_MAINNET_RPC_ENDPOINT,
  DEFAULT_TESTNET_RPC_ENDPOINT,
  PINNED_ZANO_RELEASE,
  RPC_TEMPLATES,
  type RpcMethodId,
} from "@/lib/rpc-templates";

type CodeTab = "body" | "curl" | "powershell" | "typescript" | "python";

const CODE_TABS: Array<{ id: CodeTab; label: string }> = [
  { id: "body", label: "JSON-RPC Body" },
  { id: "curl", label: "curl" },
  { id: "powershell", label: "PowerShell" },
  { id: "typescript", label: "TypeScript" },
  { id: "python", label: "Python" },
];

export function RpcBuilderTool() {
  const [method, setMethod] = useState<RpcMethodId>("getinfo");
  const [endpoint, setEndpoint] = useState<string>(DEFAULT_MAINNET_RPC_ENDPOINT);
  const [params, setParams] = useState<Record<string, string>>({
    flags: "0",
    height: "2555000",
    asset_id: "86143388bd056a8f0bab669f78f14873fac8e2dd8d57898cdb725a2d5e2e4f8f",
    offset: "0",
    count: "20",
  });
  const [activeTab, setActiveTab] = useState<CodeTab>("body");

  const selectedTemplate =
    RPC_TEMPLATES.find((t) => t.id === method) ?? RPC_TEMPLATES[0]!;

  const result = useMemo(
    () => buildRpcRequest({ method, params, endpoint }),
    [method, params, endpoint],
  );

  const examples = useMemo(() => {
    if (!result.ok) return null;
    return generateCodeExamples(result.value);
  }, [result]);

  const activeSnippet = useMemo(() => {
    if (!result.ok || !examples) return "";
    switch (activeTab) {
      case "body":
        return result.value.bodyPretty;
      case "curl":
        return examples.curl;
      case "powershell":
        return examples.powershell;
      case "typescript":
        return examples.typescript;
      case "python":
        return examples.python;
    }
  }, [activeTab, examples, result]);

  const handleLoadExample = () => {
    setEndpoint(DEFAULT_MAINNET_RPC_ENDPOINT);
    setParams((prev) => ({ ...prev, ...selectedTemplate.defaultParams }));
  };

  const handleClear = () => {
    setParams({
      flags: "",
      height: "",
      asset_id: "",
      offset: "",
      count: "",
    });
  };

  return (
    <section className={styles.toolPage} aria-labelledby="rpc-heading">
      <div className={styles.toolHeader}>
        <div className={styles.toolTitleBlock}>
          <h1 id="rpc-heading">RPC Request Builder &amp; Code Examples</h1>
          <p>
            Generate read-only Zano daemon JSON-RPC requests and safe code snippets pinned
            to {PINNED_ZANO_RELEASE.repo} v{PINNED_ZANO_RELEASE.tag}.
          </p>
        </div>
        <div className={styles.toolActions}>
          <span className={`${styles.badge} ${styles.badge_info}`}>
            Read-only example · Not executed by DevTools
          </span>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={handleLoadExample}
          >
            Load example
          </button>
          <button type="button" className={styles.secondaryButton} onClick={handleClear}>
            Clear
          </button>
          <a
            href={selectedTemplate.docsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.docsLink}
          >
            Method docs
          </a>
        </div>
      </div>

      <div className={styles.workbench}>
        <div className={styles.panel}>
          <h2>Template &amp; Parameters</h2>

          <div className={styles.fieldGroup}>
            <label htmlFor="rpc-method" className={styles.label}>
              Read-only daemon method
            </label>
            <select
              id="rpc-method"
              className={styles.select}
              value={method}
              onChange={(e) => setMethod(e.target.value as RpcMethodId)}
            >
              {RPC_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.title}
                </option>
              ))}
            </select>
            <p className={styles.hint}>{selectedTemplate.description}</p>
            <p className={styles.hint}>
              Verified in <code>{selectedTemplate.sourceLines}</code> (v
              {PINNED_ZANO_RELEASE.tag}).
            </p>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="rpc-endpoint" className={styles.label}>
              Example local daemon endpoint (never called by DevTools)
            </label>
            <input
              id="rpc-endpoint"
              type="text"
              spellCheck={false}
              className={styles.input}
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
            />
            <div className={styles.chipGroup}>
              <button
                type="button"
                className={styles.chip}
                onClick={() => setEndpoint(DEFAULT_MAINNET_RPC_ENDPOINT)}
              >
                Mainnet (:11211)
              </button>
              <button
                type="button"
                className={styles.chip}
                onClick={() => setEndpoint(DEFAULT_TESTNET_RPC_ENDPOINT)}
              >
                Testnet (:12111)
              </button>
            </div>
          </div>

          {method === "getinfo" && (
            <div className={styles.fieldGroup}>
              <label htmlFor="rpc-flags" className={styles.label}>
                flags (uint64 bitmask)
              </label>
              <input
                id="rpc-flags"
                type="text"
                className={styles.input}
                value={params.flags ?? ""}
                onChange={(e) => setParams((p) => ({ ...p, flags: e.target.value }))}
              />
              <div className={styles.chipGroup}>
                <button
                  type="button"
                  className={styles.chip}
                  onClick={() => setParams((p) => ({ ...p, flags: "0" }))}
                >
                  Minimal (0)
                </button>
                <button
                  type="button"
                  className={styles.chip}
                  onClick={() => setParams((p) => ({ ...p, flags: "1024" }))}
                >
                  TOTAL_COINS (1024)
                </button>
                <button
                  type="button"
                  className={styles.chip}
                  onClick={() => setParams((p) => ({ ...p, flags: "1048575" }))}
                >
                  All 20 named flags (1048575)
                </button>
              </div>
            </div>
          )}

          {method === "getlastblockheader" && (
            <StatusBanner
              kind="info"
              title="No parameters"
              items={["getlastblockheader takes an empty params object ({})."]}
            />
          )}

          {method === "getblockheaderbyheight" && (
            <div className={styles.fieldGroup}>
              <label htmlFor="rpc-height" className={styles.label}>
                height (uint64)
              </label>
              <input
                id="rpc-height"
                type="text"
                className={styles.input}
                value={params.height ?? ""}
                onChange={(e) => setParams((p) => ({ ...p, height: e.target.value }))}
              />
            </div>
          )}

          {method === "get_asset_info" && (
            <div className={styles.fieldGroup}>
              <label htmlFor="rpc-asset-id" className={styles.label}>
                asset_id (64-hex)
              </label>
              <input
                id="rpc-asset-id"
                type="text"
                spellCheck={false}
                className={styles.input}
                value={params.asset_id ?? ""}
                onChange={(e) => setParams((p) => ({ ...p, asset_id: e.target.value }))}
              />
            </div>
          )}

          {method === "get_assets_list" && (
            <>
              <div className={styles.fieldGroup}>
                <label htmlFor="rpc-offset" className={styles.label}>
                  offset (0–1,000,000 UI limit)
                </label>
                <input
                  id="rpc-offset"
                  type="text"
                  className={styles.input}
                  value={params.offset ?? ""}
                  onChange={(e) => setParams((p) => ({ ...p, offset: e.target.value }))}
                />
              </div>
              <div className={styles.fieldGroup}>
                <label htmlFor="rpc-count" className={styles.label}>
                  count (1–100 UI limit)
                </label>
                <input
                  id="rpc-count"
                  type="text"
                  className={styles.input}
                  value={params.count ?? ""}
                  onChange={(e) => setParams((p) => ({ ...p, count: e.target.value }))}
                />
              </div>
            </>
          )}
        </div>

        <div className={styles.panel}>
          <div className={styles.panelTitleRow}>
            <h2>Generated Example</h2>
            <CopyButton value={activeSnippet} label="Copy snippet" />
          </div>

          <div className={styles.chipGroup} role="tablist" aria-label="Output format">
            {CODE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`${styles.chip} ${
                  activeTab === tab.id ? styles.chipActive : ""
                }`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {!result.ok && (
            <StatusBanner
              kind="error"
              title="Parameter error"
              items={result.errors.map((e) => `${e.code}: ${e.message}`)}
            />
          )}

          {result.ok && (
            <>
              {result.warnings.length > 0 && (
                <StatusBanner
                  kind="warn"
                  title="Endpoint notice"
                  items={result.warnings.map((w) => w.message)}
                />
              )}

              <pre className={styles.codeBlock} data-testid="rpc-code-output">
                <code>{activeSnippet}</code>
              </pre>

              <p className={styles.hint}>
                Read-only example · Not executed by DevTools. No wallet, admin, signing,
                or state-changing RPC methods are supported.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
