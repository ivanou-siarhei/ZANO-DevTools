"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import { CopyButton } from "./CopyButton";
import { StatusBanner } from "./StatusBanner";
import styles from "./ToolPrimitives.module.scss";
import { inspectJson, JSON_LIMITS } from "@/lib/json-inspector";

const EXAMPLE_JSON = `{
  "jsonrpc": "2.0",
  "id": "0",
  "result": {
    "amount": 18446744073709551615,
    "safe_fee": 10000000000,
    "x": 1,
    "\\u0078": 2,
    "rate_hint": 0.0001
  }
}`;

export function JsonInspectorTool() {
  const [rawJson, setRawJson] = useState<string>("");
  const [fileError, setFileError] = useState<string | null>(null);

  const result = useMemo(() => {
    if (rawJson.trim().length === 0) return null;
    return inspectJson(rawJson);
  }, [rawJson]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > JSON_LIMITS.maxBytes) {
      setFileError(
        `File "${file.name}" (${file.size.toLocaleString("en-US")} bytes) exceeds the 1 MiB application limit.`,
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawJson(reader.result);
      }
    };
    reader.onerror = () => {
      setFileError("Failed to read the selected local file.");
    };
    reader.readAsText(file);
  };

  return (
    <section className={styles.toolPage} aria-labelledby="json-heading">
      <div className={styles.toolHeader}>
        <div className={styles.toolTitleBlock}>
          <h1 id="json-heading">Lossless JSON Inspector</h1>
          <p>
            Format JSON without losing numeric lexemes, detect unsafe integers (&gt; 2^53
            - 1), duplicate/escaped keys, deep nesting, and syntax errors — strictly in
            the browser.
          </p>
        </div>
        <div className={styles.toolActions}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              setFileError(null);
              setRawJson(EXAMPLE_JSON);
            }}
          >
            Load example
          </button>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              setFileError(null);
              setRawJson("");
            }}
          >
            Clear
          </button>
          <a
            href="https://docs.zano.org/docs/build/rpc-api/how-to-call-api/"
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
            <h2>JSON Input</h2>
            <label className={styles.secondaryButton}>
              Load local file
              <input
                type="file"
                accept=".json,application/json,text/plain"
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>
          </div>

          {fileError && (
            <StatusBanner kind="error" title="File rejected" items={[fileError]} />
          )}

          <div className={styles.fieldGroup}>
            <label htmlFor="json-textarea" className={styles.label}>
              Raw JSON payload (never sent to any server)
            </label>
            <textarea
              id="json-textarea"
              className={styles.textarea}
              spellCheck={false}
              placeholder='{"amount":18446744073709551615}'
              value={rawJson}
              onChange={(e) => {
                setFileError(null);
                setRawJson(e.target.value);
              }}
            />
            <p className={styles.hint}>
              Limits: 1 MiB, depth 64, 50,000 nodes, 256-char numeric lexemes. Standard
              JSON.parse is never called before lossless tokenization.
            </p>
          </div>
        </div>

        <div className={styles.panel}>
          <div className={styles.panelTitleRow}>
            <h2>Inspection Results</h2>
            <CopyButton
              value={result && result.ok ? result.value.formattedJson : ""}
              label="Copy formatted JSON"
            />
          </div>

          {!result && (
            <StatusBanner
              kind="info"
              title="Ready"
              items={[
                "Paste JSON or load a local file to inspect numeric lexemes and duplicate keys.",
              ]}
            />
          )}

          {result && !result.ok && (
            <StatusBanner
              kind="error"
              title="Inspection failed"
              items={result.errors.map((e) => `${e.code}: ${e.message}`)}
            />
          )}

          {result && result.ok && (
            <>
              <div className={styles.kvGrid}>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Unsafe integers</span>
                  <span className={styles.kvValue} data-testid="json-unsafe-count">
                    {result.value.summary.unsafeIntegerCount}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Duplicate keys</span>
                  <span className={styles.kvValue} data-testid="json-dup-count">
                    {result.value.summary.duplicateKeyCount}
                  </span>
                </div>
                <div className={styles.kvCard}>
                  <span className={styles.resultLabel}>Nodes / Max depth</span>
                  <span className={styles.kvValue}>
                    {result.value.summary.nodeCount} / {result.value.summary.maxDepth}
                  </span>
                </div>
              </div>

              {result.value.findings.length === 0 ? (
                <StatusBanner
                  kind="ok"
                  title="Clean JSON"
                  items={[
                    "Valid strict JSON with no unsafe integers, duplicate keys, or prototype keys detected.",
                  ]}
                />
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table} data-testid="json-findings-table">
                    <thead>
                      <tr>
                        <th>Pointer</th>
                        <th>Category</th>
                        <th>Raw lexeme</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.value.findings.map((f, i) => (
                        <tr key={`${f.pointer}-${f.category}-${i}`}>
                          <td className="mono">{f.pointer}</td>
                          <td>
                            <span
                              className={`${styles.badge} ${
                                f.category === "duplicate-key" ||
                                f.category === "prototype-key"
                                  ? styles.badge_error
                                  : styles.badge_warn
                              }`}
                            >
                              {f.category}
                            </span>
                          </td>
                          <td className="mono">{f.rawLexeme}</td>
                          <td>{f.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className={styles.fieldGroup}>
                <span className={styles.label}>Lossless formatted JSON</span>
                <pre className={styles.codeBlock} data-testid="json-formatted-output">
                  <code>{result.value.formattedJson}</code>
                </pre>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
