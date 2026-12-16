import styles from "@/components/ToolPrimitives.module.scss";
import { PINNED_ZANO_RELEASE } from "@/lib/rpc-templates";

export default function AboutPage() {
  return (
    <section className={styles.toolPage} aria-labelledby="about-heading">
      <div className={styles.toolHeader}>
        <div className={styles.toolTitleBlock}>
          <h1 id="about-heading">About Zano DevTools</h1>
          <p>
            Exact numbers. Clear RPC. Fewer integration mistakes. An independent,
            browser-only developer toolkit for the Zano ecosystem.
          </p>
        </div>
      </div>

      <div className={styles.workbench}>
        <div className={styles.panel}>
          <h2>Security &amp; Privacy Guarantees</h2>
          <ul>
            <li>
              <strong>100% local in the browser:</strong> No telemetry, no backend, no
              database, and no user JSON or parameters sent to any server.
            </li>
            <li>
              <strong>Zero live RPC execution:</strong> Generated JSON-RPC payloads and
              code snippets are read-only examples only.
            </li>
            <li>
              <strong>Zero wallet or key handling:</strong> Never stores funds, signs
              transactions, or asks for seed phrases, private spend keys, private view
              keys, or tracking seeds.
            </li>
            <li>
              <strong>Exact BigInt arithmetic:</strong> All financial conversions and
              supply ratios use BigInt and lossless JSON tokenization.
            </li>
            <li>
              <strong>No input persistence:</strong> Refreshing the page clears all user
              inputs; only your Light/Dark/System theme preference is stored locally.
            </li>
          </ul>
        </div>

        <div className={styles.panel}>
          <h2>Pinned Protocol Reference &amp; Limits</h2>
          <div className={styles.kvGrid}>
            <div className={styles.kvCard}>
              <span className={styles.resultLabel}>Pinned Zano release</span>
              <span className={styles.kvValue}>
                {PINNED_ZANO_RELEASE.repo} v{PINNED_ZANO_RELEASE.tag}
              </span>
            </div>
            <div className={styles.kvCard}>
              <span className={styles.resultLabel}>Commit SHA</span>
              <span className={styles.kvValue}>
                {PINNED_ZANO_RELEASE.commit.slice(0, 12)}
              </span>
            </div>
            <div className={styles.kvCard}>
              <span className={styles.resultLabel}>Verified presets</span>
              <span className={styles.kvValue}>ZANO (12) · fUSD (4)</span>
            </div>
            <div className={styles.kvCard}>
              <span className={styles.resultLabel}>JSON app limits</span>
              <span className={styles.kvValue}>1 MiB · depth 64 · 50k nodes</span>
            </div>
          </div>

          <p className={styles.hint}>
            Zano DevTools is an independent community tool, not an official product of
            Zano. Application limits (decimal range 0–36, JSON size and depth limits,
            get_assets_list UI pagination bounds) are browser-side resource safeguards,
            not consensus rules.
          </p>

          <div className={styles.row}>
            <a
              href="https://github.com/hyle-team/zano"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.docsLink}
            >
              hyle-team/zano
            </a>
            <a
              href="https://docs.zano.org/docs/build/rpc-api/how-to-call-api/"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.docsLink}
            >
              Zano RPC Docs
            </a>
            <a
              href="https://zano.org/media-kit"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.docsLink}
            >
              Zano Media Kit
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
