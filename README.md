# Chatly

**Paste your store link. Chatly reads it and answers your customers.**

Chatly is a free, open-source chat widget for online stores. It learns your
store from the website itself — products, prices, stock, delivery, payment,
FAQ — and answers customers instantly, in their own language, even when
you're away.

Nobody types 50 products into a config file. Install Chatly at the start of
a project, before products are even decided, like icons or animation.
Products added later are picked up automatically.

- **Zero config** — `<Chatly />` reads the page it sits on
- **Free forever** — MIT licensed, no API key, no account, no monthly bill
- **Never invents** — answers only from facts read on your site, each with
  its source page; unknown questions get an honest answer
- **WhatsApp optional** — if your site shares a number, Chatly finds and
  uses it for leads; if not, it works without it and never asks
- **5 languages** — English, Spanish, Portuguese, Hindi and Bangla
  (including Banglish), auto-detected per message
- **Light** — ~20 KB gzipped, accessible, light + dark, three themes

## Install (React / Next.js)

```bash
npm install chatly-widget
```

```tsx
import { Chatly } from 'chatly-widget';

export function StoreChat() {
  return <Chatly />;
}
```

That is the whole setup. In Next.js, put it in a client component
(`'use client'`) and render it in your root layout. Styles ship inside the
package — no extra CSS import.

## Install (any website, no build step)

```html
<script src="https://unpkg.com/chatly-widget/dist/chatly.global.js"></script>
<script>
  Chatly.mount();
</script>
```

## Full-site knowledge

The widget re-reads the current page on load and whenever the chat opens,
so new products and price changes show up on their own. For knowledge from
the whole site (every product page, shipping, FAQ), scan once:

```bash
npx chatly-widget scan yourstore.com --out public/chatly.knowledge.json
```

```tsx
<Chatly siteUrl="https://yourstore.com" />
```

The scanner reads the homepage, sitemap and likely pages (products,
shipping, delivery, payment, FAQ, contact) with page/time/size caps, and
writes `chatly.knowledge.json` — every fact with its source URL and a
confidence score. Re-run the scan when products or prices change a lot;
day-to-day changes are caught by the widget re-reading the page.

WhatsApp stays optional: `--whatsapp +1...` exists only as an override for
stores that don't show a number anywhere. Chatly never requires it.

## Let your AI coding tool install it (MCP)

```bash
npx chatly-mcp
```

Tools: `chatly_scan_store` (paste a store link, get what Chatly learned),
`chatly_install_snippet` (zero-config one-liner for React, Next.js or
vanilla), plus manual config helpers. Works with Claude Code, Cursor and
other MCP clients.

## How it answers

Answers are worked out in the customer's browser from your own site's data —
price, stock, sizes, delivery, payment, order, address, hours, FAQ. There
is no AI API to pay for and no server to run. If a question can't be
answered from the site, Chatly says so honestly and offers your WhatsApp
(when your site shares one) or the contact route it found.

## Honest limits

- Sites that render products with JavaScript only, or hide them behind a
  login, scan partially — Chatly reports exactly how much it learned.
  Product schema (JSON-LD), server-rendered pages and a sitemap scan best.
- Stock shown only after login can't be read.
- Full-site knowledge is a snapshot: re-run `npx chatly-widget scan` after big
  catalogue changes. The current page is always re-read live.

## Advanced: manual config

Manual config still works for stores that prefer it — but you should not
need it. Products belong on your website, not in a config file.

```tsx
<Chatly
  config={{
    shopName: 'Northwind Store',
    currency: '$',
    delivery: { charge: 5, freeAbove: 75, time: '2-3 days' },
    payments: ['Card', 'Cash on Delivery'],
    products: [{ name: 'Trail Running Shoes', price: 89, stock: 20, sizes: ['42', '43'] }],
  }}
/>
```

Optional props: `siteUrl`, `knowledgeUrl`, `knowledge`, `whatsapp`
(override only), `theme` (`cream` | `green` | `ink`), `language`,
`refreshOnOpen`.

## Try it

The demo site in `apps/demo` leads with the paste-link flow: paste a store
link, watch Chatly learn it, then chat with it. A sample skincare store is
bundled for trying without a real store.

## Development

```bash
npm install
npm run dev        # demo site
npm test           # widget tests + MCP smoke test
npm run typecheck
npm run build
```

## License

MIT. Free for stores everywhere — especially the ones answering "price?"
at midnight.
