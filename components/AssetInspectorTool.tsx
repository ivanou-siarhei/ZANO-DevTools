"use client";

import { useMemo, useState } from "react";
import { CopyButton } from "./CopyButton";
import { StatusBanner } from "./StatusBanner";
import styles from "./ToolPrimitives.module.scss";
import { inspectAssetDescriptorJson, validateAssetId } from "@/lib/asset-inspector";

const EXAMPLE_ASSET_ID =
  "86143388BD056A8F0BAB669F78F14873FAC8E2DD8D57898CDB725A2D5E2E4F8F";

const EXAMPLE_DESCRIPTOR = `{
  "id": "0",
  "jsonrpc": "2.0",
  "result": {
    "status": "OK",
    "asset_descriptor": {
      "total_max_supply": 1000000000000000,
      "current_supply": 12000000,
      "decimal_point": 4,
      "ticker": "FUSD",
      "full_name": "Freedom Dollar",
      "meta_info": "{\\"note\\": \\"Inert metadata example\\"}",
      "owner": "f74bb56a5b4fa562e679ccaadd697463498a66de4f1760b2cd40f11c3a00a7a8",
      "hidden_supply": false
    }
  }
}`;

export function AssetInspectorTool() {
  const [assetIdInput, setAssetIdInput] = useState<string>("");
  const [descriptorInput, setDescriptorInput] = useState<string>("");

  const idResult = useMemo(() => {
    if (assetIdInput.trim().length === 0) return null;
    return validateAssetId(assetIdInput);
  }, [assetIdInput]);

  const descriptorResult = useMemo(() => {
    if (descriptorInput.trim().length === 0) return null;
    return inspectAssetDescriptorJson(descriptorInput);
  }, [descriptorInput]);

  const copySummary = useMemo(() => {
    if (descriptorResult && descriptorResult.ok) {
      const d = descriptorResult.value;
      return [
        `Ticker: ${d.ticker ?? "N/A"}`,
        `Full name: ${d.fullName ?? "N/A"}`,
        `Decimals: ${d.decimalPoint ?? "N/A"}`,
        `Current supply (atomic): ${d.currentSupplyAtomic ?? "N/A"}`,
        `Current supply (human): ${d.currentSupplyHuman ?? "N/A"}`,
        `Max supply (atomic): ${d.maxSupplyAtomic ?? "N/A"}`,
        `Max supply (human): ${d.maxSupplyHuman ?? "N/A"}`,
        `Supply ratio: ${d.supplyRatioPercent ?? "Unavailable"}`,
      ].join("\n");
    }
    if (idResult && idResult.ok) {
      return idResult.value.canonical;
    }
    return "";
  }, [descriptorResult, idResult]);

  return (
    <section className={styles.toolPage} aria-labelledby="assets-heading">
      <div className={styles.toolHeader}>
        <div className={styles.toolTitleBlock}>
          <h1 id="assets-heading">Asset Inspector</h1>
          <p>
            Validate 64-hex Confidential Asset IDs and inspect raw{" "}
            <code>get_asset_info</code> or <code>asset_descriptor</code> JSON with exact
            BigInt supply ratios.
          </p>
        </div>
        <div className={styles.toolActions}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              setAssetIdInput(EXAMPLE_ASSET_ID);
              setDescriptorInput(EXAMPLE_DESCRIPTOR);
            }}
          >
            Load example
          </button>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              setAssetIdInput("");
              setDescriptorInput("");
            }}
          >
            Clear
          </button>
          <a
            href="https://docs.zano.org/docs/build/rpc-api/daemon-rpc-api/get_asset_info/"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.docsLink}
          >
            Zano docs
          </a>
        </div>
      </div>

      <div className={styles.workbench}>
        <div className={styles.panel}>
          <h2>Asset ID &amp; Descriptor JSON</h2>

          <div className={styles.fieldGroup}>
            <label htmlFor="asset-id-input" className={styles.label}>
              Asset ID (64 hex characters)
            </label>
            <input
              id="asset-id-input"
              type="text"
              spellCheck={false}
              autoComplete="off"
              className={styles.input}
              placeholder="64-character hexadecimal Asset ID"
              value={assetIdInput}
              onChange={(e) => setAssetIdInput(e.target.value)}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="asset-json-input" className={styles.label}>
              get_asset_info response or raw asset_descriptor JSON
            </label>
            <textarea
              id="asset-json-input"
              className={styles.textarea}
              spellCheck={false}
              placeholder='{"asset_descriptor": { "total_max_supply": ..., "current_supply": ..., "decimal_point": 4 }}'
              value={descriptorInput}
              onChange={(e) => setDescriptorInput(e.target.value)}
            />
            <p className={styles.hint}>
              Metadata is rendered strictly as inert text. Studio draft JSON is not mixed
              with raw Zano descriptors.
            </p>
          </div>
        </div>

        <div className={styles.panel}>
          <div className={styles.panelTitleRow}>
            <h2>Inspection Output</h2>
            <CopyButton value={copySummary} label="Copy summary" />
          </div>

          {!idResult && !descriptorResult && (
            <StatusBanner
              kind="info"
              title="Ready"
              items={[
                "Enter a 64-hex Asset ID, paste an asset_descriptor JSON, or click Load example.",
              ]}
            />
          )}

          {idResult && !idResult.ok && (
            <StatusBanner
              kind="error"
              title="Asset ID error"
              items={idResult.errors.map((e) => `${e.code}: ${e.message}`)}
            />
          )}

          {idResult && idResult.ok && (
            <div className={styles.resultBox}>
              <span className={styles.resultLabel}>
                Canonical lowercase Asset ID (format valid only)
              </span>
              <div className={styles.kvValue} data-testid="asset-canonical-id">
                {idResult.value.canonical}
              </div>
              <p className={styles.hint}>{idResult.value.disclaimer}</p>
            </div>
          )}

          {descriptorResult && !descriptorResult.ok && (
            <StatusBanner
              kind="error"
              title="Descriptor JSON error"
              items={descriptorResult.errors.map((e) => `${e.code}: ${e.message}`)}
            />
          )}

          {descriptorResult && descriptorResult.ok && (
            <>
              {descriptorResult.warnings.length > 0 && (
                <StatusBanner
                  kind="warn"
                  title="Descriptor warnings"
                  items={descriptorResult.warnings.map((w) => w.message)}
                />
              )}

              <div className={styles.kvGrid}>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Ticker</span>
                  <span className={styles.kvValue}>
                    {descriptorResult.value.ticker ?? "Missing"}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Full name</span>
                  <span className={styles.kvValue}>
                    {descriptorResult.value.fullName ?? "Missing"}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Decimal point / Min unit</span>
                  <span className={styles.kvValue}>
                    {descriptorResult.value.decimalPoint !== null
                      ? `${descriptorResult.value.decimalPoint} (${descriptorResult.value.minUnit})`
                      : "Missing / invalid"}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Supply ratio (current / max)</span>
                  <span className={styles.kvValue} data-testid="asset-supply-ratio">
                    {descriptorResult.value.supplyRatioPercent ?? "Unavailable"}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Current supply (human)</span>
                  <span className={styles.kvValue}>
                    {descriptorResult.value.currentSupplyHuman ?? "Unavailable"}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Current supply (atomic)</span>
                  <span className={styles.kvValue}>
                    {descriptorResult.value.currentSupplyAtomic ?? "Missing"}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Max supply (human)</span>
                  <span className={styles.kvValue}>
                    {descriptorResult.value.maxSupplyHuman ?? "Unavailable"}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Max supply (atomic)</span>
                  <span className={styles.kvValue}>
                    {descriptorResult.value.maxSupplyAtomic ?? "Missing"}
                  </span>
                </div>
              </div>

              {descriptorResult.value.metaInfo !== null && (
                <div className={styles.fieldGroup}>
                  <span className={styles.label}>meta_info (inert text)</span>
                  <pre className={styles.codeBlock}>
                    <code>{descriptorResult.value.metaInfo}</code>
                  </pre>
                </div>
              )}

              <StatusBanner
                kind="info"
                title="Officiality disclaimer"
                items={[descriptorResult.value.officialityDisclaimer]}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
