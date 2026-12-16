"use client";

import { useMemo, useState } from "react";
import { CopyButton } from "./CopyButton";
import { StatusBanner } from "./StatusBanner";
import styles from "./ToolPrimitives.module.scss";
import {
  atomicToHuman,
  humanToAtomic,
  MAX_DECIMALS,
  MIN_DECIMALS,
  UNIT_PRESETS,
} from "@/lib/units";

type Direction = "human-to-atomic" | "atomic-to-human";

export function UnitsTool() {
  const [direction, setDirection] = useState<Direction>("human-to-atomic");
  const [amount, setAmount] = useState<string>("");
  const [decimalsInput, setDecimalsInput] = useState<string>("12");
  const [uint64Mode, setUint64Mode] = useState<boolean>(true);

  const decimalsNum = Number(decimalsInput);
  const parsedDecimals =
    decimalsInput.trim() !== "" && Number.isInteger(decimalsNum) ? decimalsNum : -1;

  const result = useMemo(() => {
    if (amount.trim().length === 0) return null;
    if (direction === "human-to-atomic") {
      return humanToAtomic(amount, { decimals: parsedDecimals, uint64Mode });
    }
    return atomicToHuman(amount, { decimals: parsedDecimals, uint64Mode });
  }, [amount, direction, parsedDecimals, uint64Mode]);

  const primaryOutput = useMemo(() => {
    if (!result || !result.ok) return "";
    return result.value.direction === "human-to-atomic"
      ? result.value.atomicString
      : result.value.human;
  }, [result]);

  const handleLoadExample = () => {
    if (direction === "human-to-atomic") {
      setDecimalsInput("12");
      setUint64Mode(true);
      setAmount("12.5");
    } else {
      setDecimalsInput("12");
      setUint64Mode(true);
      setAmount("18446744073709551615");
    }
  };

  const handleClear = () => {
    setAmount("");
  };

  return (
    <section className={styles.toolPage} aria-labelledby="units-heading">
      <div className={styles.toolHeader}>
        <div className={styles.toolTitleBlock}>
          <h1 id="units-heading">Atomic Unit Converter</h1>
          <p>
            Exact BigInt conversion between human-readable Zano amounts and atomic integer
            units without JavaScript floating-point rounding.
          </p>
        </div>
        <div className={styles.toolActions}>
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
            href="https://docs.zano.org/docs/build/exchange-guidelines/multi-assets-custody-guide/"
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
            <h2>Input</h2>
            <div
              className={styles.chipGroup}
              role="group"
              aria-label="Conversion direction"
            >
              <button
                type="button"
                className={`${styles.chip} ${
                  direction === "human-to-atomic" ? styles.chipActive : ""
                }`}
                aria-pressed={direction === "human-to-atomic"}
                onClick={() => setDirection("human-to-atomic")}
              >
                Human → Atomic
              </button>
              <button
                type="button"
                className={`${styles.chip} ${
                  direction === "atomic-to-human" ? styles.chipActive : ""
                }`}
                aria-pressed={direction === "atomic-to-human"}
                onClick={() => setDirection("atomic-to-human")}
              >
                Atomic → Human
              </button>
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <span className={styles.label}>Verified presets</span>
            <div className={styles.chipGroup}>
              {UNIT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`${styles.chip} ${
                    decimalsInput === String(preset.decimals) ? styles.chipActive : ""
                  }`}
                  onClick={() => setDecimalsInput(String(preset.decimals))}
                  title={preset.sourceNote}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="units-decimals" className={styles.label}>
              Decimal precision ({MIN_DECIMALS}–{MAX_DECIMALS})
            </label>
            <input
              id="units-decimals"
              type="number"
              min={MIN_DECIMALS}
              max={MAX_DECIMALS}
              step={1}
              className={styles.input}
              value={decimalsInput}
              onChange={(e) => setDecimalsInput(e.target.value)}
            />
            <p className={styles.hint}>
              Range 0–36 is an application resource limit, not a protocol rule.
            </p>
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="units-amount" className={styles.label}>
              {direction === "human-to-atomic"
                ? "Human amount (decimal string, '.' separator)"
                : "Atomic amount (unsigned integer string)"}
            </label>
            <input
              id="units-amount"
              type="text"
              inputMode="decimal"
              spellCheck={false}
              autoComplete="off"
              className={styles.input}
              placeholder={
                direction === "human-to-atomic"
                  ? "e.g. 12.5"
                  : "e.g. 18446744073709551615"
              }
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <p className={styles.hint}>
              Max 128 characters. Exponential notation, negative signs, and ambiguous
              separators are rejected.
            </p>
          </div>

          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              checked={uint64Mode}
              onChange={(e) => setUint64Mode(e.target.checked)}
            />
            Enforce uint64 upper bound (18446744073709551615)
          </label>
        </div>

        <div className={styles.panel}>
          <div className={styles.panelTitleRow}>
            <h2>Exact Output</h2>
            <CopyButton value={primaryOutput} label="Copy result" />
          </div>

          {!result && (
            <StatusBanner
              kind="info"
              title="Ready"
              items={[
                "Enter an amount or click Load example to compute an exact BigInt conversion.",
              ]}
            />
          )}

          {result && !result.ok && (
            <StatusBanner
              kind="error"
              title="Validation error"
              items={result.errors.map((e) => `${e.code}: ${e.message}`)}
            />
          )}

          {result && result.ok && (
            <>
              <div className={styles.resultBox}>
                <span className={styles.resultLabel}>
                  {result.value.direction === "human-to-atomic"
                    ? "Exact atomic units (integer)"
                    : "Exact human amount (canonical decimal)"}
                </span>
                <div className={styles.resultValue} data-testid="units-primary-output">
                  {primaryOutput}
                </div>
              </div>

              {result.warnings.length > 0 && (
                <StatusBanner
                  kind="warn"
                  title="Notice"
                  items={result.warnings.map((w) => w.message)}
                />
              )}

              <div className={styles.kvGrid}>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Minimum unit (1 atomic)</span>
                  <span className={styles.kvValue}>{result.value.minUnit}</span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>
                    Max representable {result.value.uint64Mode ? "(uint64)" : "(BigInt)"}
                  </span>
                  <span className={styles.kvValue}>
                    {result.value.maxRepresentableHuman ?? "Unbounded"}
                  </span>
                </div>
                {result.value.direction === "atomic-to-human" && (
                  <div className={styles.kvCard}>
                    <span className={styles.resultLabel}>Fixed precision</span>
                    <span className={styles.kvValue}>{result.value.humanFixed}</span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
