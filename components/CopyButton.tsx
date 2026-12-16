"use client";

import { useState } from "react";
import styles from "./ToolPrimitives.module.scss";

export function CopyButton({
  value,
  label = "Copy",
  disabled = false,
}: {
  value: string;
  label?: string;
  disabled?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value || disabled) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className={styles.secondaryButton}
      onClick={handleCopy}
      disabled={disabled || !value}
      aria-live="polite"
    >
      {copied ? "Copied" : label}
    </button>
  );
}
