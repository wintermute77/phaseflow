# 0001 — Local development toolchain

**Status** — Accepted for M0

## Context

Phaseflow needs repeatable desktop development and a static build. On the initial Mac, the default nvm alias follows the newest installed Node version. Adding another runtime to that installation would change other projects' defaults.

## Decision

Pin Node 24 LTS in `.nvmrc` and pnpm in the package manifest. Document a checkout-local nvm directory and use a frozen lockfile for reproducible installs. Use strict TypeScript, React and Vite, Vitest for the shell and a pinned Wrangler CLI for Workers Static Assets. Introduce Playwright with M1a playback.

## Alternatives and consequences

A shared nvm installation saves disk space but can affect other terminals. The isolated setup needs separate activation and a runtime per checkout. npm alone would avoid a bootstrap step but diverge from the agreed pnpm workflow. Separate Vite and Wrangler previews add a local check while keeping the application independent of Cloudflare tooling. Static rendering tests cover shell content only. Browser behaviour needs separate verification.
