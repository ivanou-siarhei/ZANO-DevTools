import styles from "./ToolPrimitives.module.scss";

export type BannerKind = "ok" | "warn" | "error" | "info";

const BADGE_META: Record<BannerKind, { symbol: string; label: string }> = {
  ok: { symbol: "✓", label: "Valid" },
  warn: { symbol: "!", label: "Warning" },
  error: { symbol: "✕", label: "Error" },
  info: { symbol: "i", label: "Info" },
};

export function StatusBanner({
  kind,
  title,
  items,
}: {
  kind: BannerKind;
  title?: string;
  items: string[];
}) {
  if (items.length === 0) return null;
  const meta = BADGE_META[kind];

  return (
    <div
      className={`${styles.banner} ${styles[`banner_${kind}`]}`}
      role={kind === "error" ? "alert" : "status"}
    >
      <div className={styles.bannerHeader}>
        <span className={styles.bannerIcon} aria-hidden="true">
          {meta.symbol}
        </span>
        <strong>{title ?? meta.label}</strong>
      </div>
      {items.length === 1 ? (
        <p className={styles.bannerText}>{items[0]}</p>
      ) : (
        <ul className={styles.bannerList}>
          {items.map((msg, idx) => (
            <li key={`${idx}-${msg.slice(0, 24)}`}>{msg}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
