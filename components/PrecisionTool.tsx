"use client";

import { useMemo, useState } from "react";
import { CopyButton } from "./CopyButton";
import { StatusBanner, type BannerKind } from "./StatusBanner";
import styles from "./ToolPrimitives.module.scss";
import { inspectIntegerPrecision, type ArithmeticRisk } from "@/lib/precision";

const QUICK_EXAMPLES = [
  { label: "2^53 - 1 (MAX_SAFE)", value: "9007199254740991" },
  { label: "2^53 (Exact, Unsafe)", value: "9007199254740992" },
  { label: "2^53 + 1 (Error = 1)", value: "9007199254740993" },
  { label: "uint64 max", value: "18446744073709551615" },
] as const;

const RISK_BANNER: Record<ArithmeticRisk, { kind: BannerKind; label: string }> = {
  safe: { kind: "ok", label: "Safe integer" },
  "unsafe-exact": { kind: "warn", label: "Exact but NOT safe" },
  corrupted: { kind: "error", label: "Precision lost" },
  "overflow-infinity": { kind: "error", label: "Overflow to Infinity" },
};

export function PrecisionTool() {
  const [input, setInput] = useState<string>("");

  const result = useMemo(() => {
    if (input.trim().length === 0) return null;
    return inspectIntegerPrecision(input);
  }, [input]);

  const copySummary = useMemo(() => {
    if (!result || !result.ok) return "";
    const v = result.value;
    return [
      `Exact BigInt: ${v.exactString}`,
      `JS Number represented: ${v.representedIntegerString ?? v.jsNumberDisplay}`,
      `Absolute error: ${v.absoluteErrorString ?? "Infinity (unbounded)"}`,
      `Number.isSafeInteger: ${String(v.isSafeInteger)}`,
      `Exact representable: ${String(v.isExactRepresentable)}`,
    ].join("\n");
  }, [result]);

  return (
    <section className={styles.toolPage} aria-labelledby="precision-heading">
      <div className={styles.toolHeader}>
        <div className={styles.toolTitleBlock}>
          <h1 id="precision-heading">Precision Inspector</h1>
          <p>
            Compare an exact BigInt integer against JavaScript IEEE 754 Number
            representation. Separates exact representability from{" "}
            <code>Number.isSafeInteger</code>.
          </p>
        </div>
        <div className={styles.toolActions}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setInput("9007199254740993")}
          >
            Load example
          </button>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => setInput("")}
          >
            Clear
          </button>
          <a
            href="https://docs.zano.org/docs/build/rpc-api/testnet/wallet-rpc/"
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
          <div className={styles.panelTitleRow}>
            <h2>Integer Input</h2>
          </div>

          <div className={styles.fieldGroup}>
            <span className={styles.label}>Boundary presets</span>
            <div className={styles.chipGroup}>
              {QUICK_EXAMPLES.map((ex) => (
                <button
                  key={ex.value}
                  type="button"
                  className={`${styles.chip} ${
                    input === ex.value ? styles.chipActive : ""
                  }`}
                  onClick={() => setInput(ex.value)}
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="precision-input" className={styles.label}>
              Exact base-10 integer
            </label>
            <input
              id="precision-input"
              type="text"
              spellCheck={false}
              autoComplete="off"
              className={styles.input}
              placeholder="e.g. 9007199254740993"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <p className={styles.hint}>
              MVP scope: integers only. BigInt is used as the exact reference; Number is
              used intentionally only for the demonstration comparison.
            </p>
          </div>
        </div>

        <div className={styles.panel}>
          <div className={styles.panelTitleRow}>
            <h2>Comparison Report</h2>
            <CopyButton value={copySummary} label="Copy report" />
          </div>

          {!result && (
            <StatusBanner
              kind="info"
              title="Ready"
              items={[
                "Enter an integer or select a boundary preset to inspect JavaScript Number precision.",
              ]}
            />
          )}

          {result && !result.ok && (
            <StatusBanner
              kind="error"
              title="Invalid input"
              items={result.errors.map((e) => `${e.code}: ${e.message}`)}
            />
          )}

          {result && result.ok && (
            <>
              <StatusBanner
                kind={RISK_BANNER[result.value.risk].kind}
                title={RISK_BANNER[result.value.risk].label}
                items={[result.value.summary, result.value.furtherArithmeticNote]}
              />

              <div className={styles.kvGrid}>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Exact reference (BigInt)</span>
                  <span className={styles.kvValue} data-testid="precision-exact">
                    {result.value.exactString}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>
                    JS Number actually represents
                  </span>
                  <span className={styles.kvValue} data-testid="precision-represented">
                    {result.value.representedIntegerString ??
                      result.value.jsNumberDisplay}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Absolute error</span>
                  <span className={styles.kvValue} data-testid="precision-error">
                    {result.value.absoluteErrorString ?? "Overflow (Infinity)"}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Number.isSafeInteger</span>
                  <span className={styles.kvValue} data-testid="precision-safe">
                    {result.value.isSafeInteger ? "true (Safe)" : "false (Unsafe)"}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Exactly representable</span>
                  <span className={styles.kvValue} data-testid="precision-exact-rep">
                    {result.value.isExactRepresentable
                      ? "true (Exact)"
                      : "false (Rounded)"}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Fits uint64</span>
                  <span className={styles.kvValue}>
                    {result.value.fitsUint64 ? "Yes (0..2^64-1)" : "No"}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
