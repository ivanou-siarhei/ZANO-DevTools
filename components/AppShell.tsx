"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useTheme, type ThemeMode } from "./ThemeProvider";
import styles from "./AppShell.module.scss";

const NAV_ITEMS = [
  { href: "/units/", label: "Units", matchRoot: true },
  { href: "/precision/", label: "Precision", matchRoot: false },
  { href: "/json/", label: "JSON", matchRoot: false },
  { href: "/assets/", label: "Assets", matchRoot: false },
  { href: "/rpc/", label: "RPC", matchRoot: false },
  { href: "/about/", label: "About", matchRoot: false },
] as const;

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const { theme, setTheme } = useTheme();

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.brand}>
            <svg
              width="30"
              height="30"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="8" fill="#0C0C3A" />
              <path
                d="M8 10.5H24L11.5 21.5H24"
                stroke="#16D1D6"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="23.5" cy="10.5" r="2.2" fill="#274CFF" />
            </svg>
            <span>
              <span className={styles.brandName}>Zano DevTools</span>
              <span className={styles.brandTagline}>
                Exact numbers. Clear RPC. Fewer integration mistakes.
              </span>
            </span>
          </Link>

          <nav className={styles.nav} aria-label="Primary tools">
            {NAV_ITEMS.map((item) => {
              const normalizedPath = pathname.endsWith("/") ? pathname : `${pathname}/`;
              const isActive =
                normalizedPath === item.href ||
                (item.matchRoot && normalizedPath === "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`${styles.navLink} ${isActive ? styles.navLinkActive : ""}`}
                  aria-current={isActive ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className={styles.themeGroup} role="group" aria-label="Color theme">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`${styles.themeButton} ${
                  theme === opt.value ? styles.themeButtonActive : ""
                }`}
                aria-pressed={theme === opt.value}
                onClick={() => setTheme(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className={styles.main}>{children}</main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>
            Independent community tool — not an official product of Zano. All calculations
            run locally in your browser.
          </span>
          <span>
            Pinned reference: hyle-team/zano v2.2.3.609 · Zero live RPC · Zero telemetry
          </span>
        </div>
      </footer>
    </div>
  );
}
