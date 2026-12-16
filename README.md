# Zano DevTools

**Exact numbers. Clear RPC. Fewer integration mistakes.**

Zano DevTools is an independent, browser-only developer toolkit for the Zano ecosystem. It helps integrators avoid common bugs with atomic units, JavaScript `Number` precision loss, lossless JSON parsing, Confidential Asset descriptors, and read-only daemon JSON-RPC request construction.

> **Disclaimer:** Zano DevTools is an independent community tool, not an official product of Zano. It does not store funds, sign transactions, execute live RPC calls, or request seed phrases or private keys.

## MVP Tools

1. **Atomic Unit Converter (`/units/`)** — Bidirectional exact `BigInt` conversion between human decimal amounts and atomic integer units. Includes verified presets (**ZANO · 12 decimals**, **fUSD · 4 decimals**), manual precision `0–36` (application limit), and `uint64` mode (`18446744073709551615`).
2. **Precision Inspector (`/precision/`)** — Compares exact `BigInt` integers against IEEE 754 JavaScript `Number` representation, clearly distinguishing exact representability (e.g. `2^53 = 9007199254740992`) from `Number.isSafeInteger` (`2^53 - 1 = 9007199254740991`) and safely handling `Infinity`/`NaN`.
3. **Lossless JSON Inspector (`/json/`)** — Formats JSON without losing numeric lexemes, flags integers outside JavaScript's safe range, detects duplicate keys (including Unicode-escaped keys like `{"x":1,"\u0078":2}`), flags prototype-pollution keys, and enforces strict resource limits (`1 MiB`, depth `64`, `50,000` nodes, `256`-char numeric lexemes) before materializing objects.
4. **Asset Inspector (`/assets/`)** — Validates 64-hex Confidential Asset IDs (lowercase canonical form) and inspects raw `get_asset_info` responses or `asset_descriptor` objects using exact `BigInt` supply ratios (e.g. `0.0000012%` instead of `0.00%`), reporting `max=0`, `current > max` anomalies, and `hidden_supply` notices without mutating values.
5. **RPC Request Builder & Code Examples (`/rpc/`)** — Read-only generator for five verified Zano daemon JSON-RPC methods (`getinfo`, `getlastblockheader`, `getblockheaderbyheight`, `get_asset_info`, `get_assets_list`) with safe `curl`, PowerShell, lossless TypeScript (`response.text()` + `lossless-json`), and Python (`Decimal`) snippets. Never executes requests.

## Pinned Protocol Reference

- **Repository:** [`hyle-team/zano`](https://github.com/hyle-team/zano)
- **Release Tag:** `2.2.3.609` (commit `2ae520cb6959302d47d43b0f413e383ef41e7c09`)
- **Verified Presets:** ZANO `12` (`src/currency_core/currency_config.h`), fUSD `4` (`https://api.zano.org/assets_whitelist.json`)
- **Default Local Daemon Port:** Mainnet `11211`, Testnet `12111`

## Development & Verification

Requirements: Node.js 24 LTS and `pnpm@9.15.0`.

```bash
pnpm install
pnpm dev            # Local development server
pnpm lint           # ESLint
pnpm typecheck      # TypeScript strict check
pnpm format:check   # Prettier formatting check
pnpm test           # Vitest unit & security tests
pnpm build          # Next.js static export into out/
pnpm test:e2e       # Playwright E2E tests
```

Subpath static export verification:

```bash
NEXT_PUBLIC_BASE_PATH=/zano-devtools pnpm build
```

## Security & Privacy Boundaries

- 100% client-side static export — zero backend, zero database, zero telemetry.
- Zero automatic network requests; zero wallet SDK; no Send/Execute button on RPC templates.
- User inputs are never auto-restored on page reload (only the Light/Dark/System theme preference is saved in `localStorage`).
- Asset metadata (`ticker`, `full_name`, `meta_info`) is always rendered as inert text.

## Roadmap

- Standalone npm package for exact Zano units and lossless JSON utilities (if demand warrants).
- Schema diff between Zano daemon RPC releases and additional documented read-only templates.
- Offline PWA packaging and optional Node Doctor report schema import.
