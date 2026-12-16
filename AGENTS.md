# AGENTS.md — Zano DevTools

Project rules and conventions for AI coding agents working in this repository.

## Scope & Boundaries

- Single source of truth for requirements: `docs/SPEC.md`. Do not alter requirements without owner approval.
- Implement only the five MVP tools: Atomic Unit Converter, Precision Inspector, JSON Inspector, Asset Inspector, and RPC Request Builder & Code Examples, plus the About page.
- All operations run locally in the browser. Zero live RPC calls, zero wallet SDK, zero telemetry, zero backend/DB/auth.
- Never request or store seed phrases, private spend keys, private view keys, or tracking seeds.

## Stack & Commands

- Node.js 24 LTS, pinned `pnpm`, TypeScript (`strict: true`), Next.js Static Export (`output: "export"`), React 19, SCSS Modules (no Tailwind).
- Mandatory quality gates:
  - `pnpm lint`
  - `pnpm typecheck`
  - `pnpm test`
  - `pnpm format:check`
  - `pnpm build`
  - `pnpm test:e2e`
- Verify static export both at root (`/`) and subpath (`/zano-devtools/`).

## Arithmetic & Security Invariants

- Use `BigInt` and exact decimal strings for all financial/atomic arithmetic. Never use `Number` for exact sums (except intentionally inside Precision Inspector's demonstration branch, with `BigInt` as reference).
- Never call `JSON.parse` on untrusted JSON before lossless tokenization, duplicate-key detection (including Unicode escapes), and resource limit checks (1 MiB, depth 64, 50,000 nodes, 256-char numeric lexeme).
- Never execute JSON, render metadata as HTML, or merge untrusted keys into object prototypes (`Object.create(null)` / `Map`).
- Generated RPC requests and code examples are read-only examples only (`Read-only example`, `Not executed by DevTools`). Never interpolate user input directly into shell commands.

## Git & Release Safety

- Do not push, merge to `main`, or deploy without explicit owner approval.
- Update `docs/HANDOFF.md` at the end of a session; keep `docs/DECISIONS.md` concise (ADRs only).
