import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { ThemeProvider } from "@/components/ThemeProvider";
import "@/styles/globals.scss";

export const metadata: Metadata = {
  title: "Zano DevTools — Exact numbers. Clear RPC. Fewer integration mistakes.",
  description:
    "Browser-only developer toolkit for Zano: Atomic Unit Converter, Precision Inspector, Lossless JSON Inspector, Asset Inspector, and Read-only RPC Request Builder.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="system" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <AppShell>{children}</AppShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
