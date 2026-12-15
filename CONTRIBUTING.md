# Contributing to Chatly

Thanks for helping small stores answer their customers. Contributions of every size are welcome.

## Setup

```bash
npm install
npm run dev        # demo site with live playground
npm test           # engine + scanner tests + MCP smoke test
npm run typecheck
npm run build
```

## Where things live

- `packages/widget` — the `chatly` package: scanner/extraction (`src/extract.ts`, `src/scan.ts`), CLI (`src/cli.ts`), answer engine (`src/engine.ts`), React widget, styles
- `packages/mcp` — the `chatly-mcp` MCP server (stdio JSON-RPC, uses `chatly-widget/scan`)
- `apps/demo` — demo/landing site (Vite + React) with paste-link scan flow; `api/scan.ts` is the Vercel function, Vite middleware runs the same handler locally (`CHATLY_SCAN_ALLOW_PRIVATE=1` only for the local sample store, never in production)

## Adding a language

1. Add intent keywords for your language in `INTENT_KEYWORDS` in `packages/widget/src/engine.ts`.
2. Add a `Strings` entry for the locale (greeting, chips, price/stock/delivery phrasing, honest fallback).
3. Add detection in `detectLanguage` if the script or common words make it reliable.
4. Add tests in `src/engine.test.ts` — at least price, delivery, and an unknown question that must not invent an answer.

## Ground rules

- **Never invent data.** If the answer was not read from the store's site, Chatly must say so honestly. WhatsApp handoff only when the site shares a number — never ask for one. This is the core promise of the project; PRs that weaken it won't be merged.
- **No API keys, no network calls, no tracking** in the default path. Optional hooks must stay opt-in.
- **Keep it light.** The widget is ~20 KB gzipped; please check bundle size before adding dependencies (prefer none).
- **Accessible by default.** Keyboard, aria labels, focus states, reduced motion.

## Pull requests

- One change per PR, with tests for engine changes.
- Run `npm test`, `npm run typecheck`, and `npm run build` before opening.
- Describe what a store owner or customer would notice, not just what the code does.
