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
and `answerQuestion` from `chatly-widget`.

## Smarter answers (v0.3.0)

Still no AI API and no cost — the built-in engine now also handles:

- **Conversation memory** — "How much is it?" resolves to the last
  discussed product (also "এটার দাম কত?" and equivalents).
- **Two questions at once** — "Price and delivery charge?" answers both.
- **Recommendations** — "What do you recommend for dry skin?" matches
  product tags and descriptions.
- **Budget** — "Under $20?" / "20 dollar er moddhe?" lists what fits,
  and says honestly when nothing does.
- **Comparison** — "Serum or cream, which is better?" shows both side by
  side with real prices and stock.
- **Best / most popular** — ranked by `rating` + `reviewCount` when your
  products carry them; without rating data it says so instead of guessing.
- **Guided ordering** — the chat collects name, address and phone, then
  opens WhatsApp with the order summary (only when your site shares a
  WhatsApp number; otherwise it shows the summary and your contact route).
- **Typo tolerance** — "delivry charge?" still gets the delivery answer.

Optional config fields (all repeated verbatim, never invented):

```tsx
<Chatly
  config={{
    shopName: 'Northwind Store',
    products: [
      { name: 'Trail Running Shoes', price: 89, stock: 20, rating: 4.8, reviewCount: 320 },
    ],
    offers: 'Use code FIRST10 for 10% off your first order.',
    returns: 'Unused items can be returned within 14 days.',
    warranty: '1-year warranty on manufacturing defects.',
    faqs: [
      { question: 'Do you ship nationwide?', answer: 'Yes, we ship nationwide.' },
      { question: 'What is your return policy?', answer: 'Returns within 14 days.' },
    ],
    onAddToCart: (product) => cart.add(product),
    onUnanswered: (question) => console.log('Unanswered:', question),
  }}
/>
```

- `offers` / `returns` / `warranty` — your real policy text. Without them,
  Chatly answers those questions from your FAQ, or honestly says it does
  not know. It never invents a policy.
- `faqs` — your own question/answer pairs, matched with keyword overlap,
  synonyms and light typo tolerance (site-scanned FAQs merge in too).
- `onAddToCart(product)` — shows an "Add to cart" button on product cards
  in the chat, wired to your cart.
- `onUnanswered(question)` — called for every question Chatly could not
  answer, so you can review them and add FAQ entries. The widget also
  keeps the latest 100 in `localStorage` under `chatly:unanswered`.
  No network calls are made.

Programmatic use keeps conversation memory too:

```ts
let context = {};
const first = answerQuestion('Tell me about the serum', config, context);
context = first.context;
const followUp = answerQuestion('How much is it?', config, context);
```

## Honest limits

JavaScript-only or login-walled product pages scan partially; Chatly
reports how much it learned. Product schema (JSON-LD), server-rendered
pages and a sitemap scan best.

MIT licensed.
