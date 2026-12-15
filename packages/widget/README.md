# chatly

**Paste your store link. Chatly reads it and answers your customers.**

Free, open-source chat widget for online stores. It learns products,
prices, stock, delivery, payment and FAQ from the website itself — nobody
types a catalogue into config. No API key, no account, no monthly bill.

## Install

```bash
npm install chatly-widget
```

```tsx
import { Chatly } from 'chatly-widget';

export function StoreChat() {
  return <Chatly />;
}
```

Install it at project start, before products are decided. The widget
re-reads the current page on load and when the chat opens, so products
added later are picked up automatically. Styles ship in the package.

Plain HTML:

```html
<script src="https://unpkg.com/chatly-widget/dist/chatly.global.js"></script>
<script>Chatly.mount();</script>
```

## Full-site knowledge (CLI)

```bash
npx chatly-widget scan yourstore.com --out public/chatly.knowledge.json
```

```tsx
<Chatly siteUrl="https://yourstore.com" />
```

The scanner reads homepage, sitemap and likely pages with page/time/size
caps and SSRF protections, and writes knowledge JSON with a source URL and
confidence per fact. Re-run after big catalogue changes.

## WhatsApp is optional

If your site shares a WhatsApp/business number anywhere, Chatly detects it
and uses it for lead handoff. If there is no number, Chatly never asks —
unknown questions get an honest answer plus any contact route found on the
site. `<Chatly whatsapp="+1..." />` is an override, never a requirement.

## Props

| Prop | What it does |
| --- | --- |
| `siteUrl` | Store URL; loads `<siteUrl>/chatly.knowledge.json` |
| `knowledgeUrl` | Direct URL of a knowledge JSON file |
| `knowledge` | Knowledge object (or JSON string) from a scan |
| `whatsapp` | Optional override number |
| `theme` | `cream` (default), `green`, `ink` |
| `language` | `auto` (default), `en`, `es`, `pt`, `hi`, `bn` |
| `refreshOnOpen` | Re-read the page when chat opens (default `true`) |
| `config` | Advanced/manual config (backwards compatible) |

Programmatic use: `scanStore` from `chatly-widget/scan`, plus
`knowledgeFromHtml`, `extractKnowledgeFromDocument`, `knowledgeToConfig`
and `answerQuestion` from `chatly`.

## Honest limits

JavaScript-only or login-walled product pages scan partially; Chatly
reports how much it learned. Product schema (JSON-LD), server-rendered
pages and a sitemap scan best.

MIT licensed.
