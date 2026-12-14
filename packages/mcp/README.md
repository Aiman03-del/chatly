# chatly-mcp

MCP server that lets Claude Code, Cursor and other AI coding tools install
[Chatly](../widget) — the free chat widget that reads a store website
itself and answers customers. No API key.

## Use

```bash
npx chatly-mcp
```

Add it to your MCP client config as a stdio server running `npx chatly-mcp`.

## Tools

- **`chatly_scan_store`** — paste a store link; returns what Chatly learned
  (products, prices, delivery, payment, FAQ, WhatsApp when the site shows
  one) plus `chatly.knowledge.json` content. Nobody types a catalogue.
- **`chatly_install_snippet`** — zero-config one-liner for React, Next.js
  or vanilla HTML: `return <Chatly />;`. WhatsApp optional.
- **`chatly_generate_config`** — advanced/manual config from typed details.
- **`chatly_validate_config`** — checks a manual config and warns about
  gaps (WhatsApp absence is noted as optional, never an error).

The scan tool fetches the store URL you give it with SSRF protections
(public http/https only, private/metadata addresses blocked, size/time/
page caps).

MIT licensed.
