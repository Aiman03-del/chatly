import type { ChatlyKnowledge, KnowledgeFaq, KnowledgeProduct } from './knowledge';
import { currencySymbol, summarizeKnowledge } from './knowledge';

/**
 * Reading a store page.
 *
 * Pure string parsing — no DOM, no dependencies — so the exact same code
 * runs in the browser (zero-config widget reading the current page), in
 * Node (CLI / MCP / demo scan endpoint) and in tests.
 *
 * Only facts that are actually on the page are returned. Structured data
 * (JSON-LD Product schema, microdata, Open Graph product tags) is trusted
 * most; visible product cards (name + price) are a lower-confidence
 * fallback for stores without schema markup.
 */

export interface PageFacts {
  url: string;
  storeName?: string;
  products: KnowledgeProduct[];
  whatsapp?: string;
  phone?: string;
  email?: string;
  address?: string;
  hours?: string;
  currencyCode?: string;
  currency?: string;
  deliveryCharge?: number;
  freeAbove?: number;
  deliveryTime?: string;
  deliveryNote?: string;
  payments: string[];
  faqs: KnowledgeFaq[];
  /** Same-origin links worth scanning next (products, shipping, faq…). */
  links: string[];
  warnings: string[];
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…',
  ndash: '–', mdash: '—', copy: '©', reg: '®', trade: '™',
  euro: '€', pound: '£', yen: '¥', cent: '¢', deg: '°',
};

export function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => safeCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => safeCodePoint(parseInt(dec, 10)))
    .replace(/&([a-zA-Z]+);/g, (whole, name) => NAMED_ENTITIES[name.toLowerCase()] ?? whole);
}

function safeCodePoint(n: number): string {
  try {
    return String.fromCodePoint(n);
  } catch {
    return '';
  }
}

export function stripTags(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function attr(tag: string, name: string): string | undefined {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  const value = m?.[1] ?? m?.[2] ?? m?.[3];
  return value ? decodeEntities(value.trim()) : undefined;
}

function metaContent(html: string, key: string): string | undefined {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const prop = attr(tag, 'property') ?? attr(tag, 'name') ?? attr(tag, 'itemprop');
    if (prop?.toLowerCase() === key.toLowerCase()) {
      const content = attr(tag, 'content');
      if (content) return content;
    }
  }
  return undefined;
}

function absoluteUrl(href: string | undefined, base: string): string | undefined {
  if (!href) return undefined;
  try {
    return new URL(href, base).toString();
  } catch {
    return undefined;
  }
}

/* ------------------------------ prices ------------------------------ */

const SYMBOL_TO_CODE: Record<string, string> = {
  $: 'USD', '€': 'EUR', '£': 'GBP', '₹': 'INR', '৳': 'BDT', '₦': 'NGN',
  '₱': 'PHP', '¥': 'JPY', '₩': 'KRW', '₫': 'VND', '฿': 'THB', '₺': 'TRY',
  'zł': 'PLN', 'R$': 'BRL', 'Rs': 'PKR', 'Rp': 'IDR', 'RM': 'MYR',
  'A$': 'AUD', 'C$': 'CAD', 'S$': 'SGD', 'HK$': 'HKD', 'KSh': 'KES',
};

export interface ParsedPrice {
  amount: number;
  currencyCode?: string;
  symbol?: string;
}

/** Parse "1,299.00", "1.299,00", "1299", "89.5" — returns null when unreadable. */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[^\d.,]/g, '').trim();
  if (!s) return null;
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    // The later separator is the decimal one.
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    const decimals = s.length - lastComma - 1;
    s = decimals === 3 && s.indexOf(',') === lastComma ? s.replace(',', '') : s.replace(',', '.');
  } else if (lastDot >= 0) {
    const decimals = s.length - lastDot - 1;
    if (decimals === 3 && s.indexOf('.') === lastDot && Number(s.slice(0, lastDot)) >= 1) {
      // "1.299" is a thousands separator in many locales; "89.500" is not a price.
      s = s.replace('.', '');
    }
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const PRICE_RE =
  /(R\$|A\$|C\$|S\$|HK\$|KSh|Rs\.?|Rp|RM|zł|[$€£₹৳₦₱¥₩₫฿₺])\s?(\d[\d.,]*\d|\d)|\b(USD|EUR|GBP|INR|BDT|BRL|PKR|NGN|IDR|PHP|JPY|AUD|CAD|ZAR|KES|AED|TRY|PLN|SGD|HKD|KRW|VND|THB|MYR|EGP|LKR|NPR)\s?(\d[\d.,]*\d|\d)|(\d[\d.,]*\d|\d)\s?(USD|EUR|GBP|INR|BDT|BRL|PKR|NGN|IDR|PHP|JPY|AUD|CAD|ZAR|KES|AED|TRY|PLN|SGD|HKD|KRW|VND|THB|MYR|EGP|LKR|NPR|tk|TK|৳)/g;

export function findPrices(text: string): Array<ParsedPrice & { index: number; raw: string }> {
  const out: Array<ParsedPrice & { index: number; raw: string }> = [];
  for (const m of text.matchAll(PRICE_RE)) {
    const symbol = m[1];
    const codeBefore = m[3];
    const codeAfter = m[6];
    const amountRaw = m[2] ?? m[4] ?? m[5];
    if (!amountRaw) continue;
    const amount = parseAmount(amountRaw);
    if (amount === null || amount > 10_000_000) continue;
    const currencyCode =
      codeBefore ?? (codeAfter === 'tk' || codeAfter === 'TK' || codeAfter === '৳' ? 'BDT' : codeAfter) ??
      (symbol ? SYMBOL_TO_CODE[symbol.replace(/\.$/, '')] ?? SYMBOL_TO_CODE[symbol] : undefined);
    out.push({
      amount,
      currencyCode,
      symbol: symbol ?? currencySymbol(currencyCode),
      index: m.index ?? 0,
      raw: m[0],
    });
  }
  return out;
}

/* ----------------------------- JSON-LD ------------------------------ */

function jsonLdBlocks(html: string): unknown[] {
  const blocks: unknown[] = [];
  const re = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(re)) {
    try {
      blocks.push(JSON.parse(decodeEntities(m[1]).trim()));
    } catch {
      // Broken schema on the page — skip it, other extractors still run.
    }
  }
  return blocks;
}

function* walkJsonLd(node: unknown): Generator<Record<string, unknown>> {
  if (Array.isArray(node)) {
    for (const item of node) yield* walkJsonLd(item);
  } else if (node && typeof node === 'object') {
    const obj = node as Record<string, unknown>;
    yield obj;
    for (const value of Object.values(obj)) {
      if (value && typeof value === 'object') yield* walkJsonLd(value);
    }
  }
}

function typeIncludes(node: Record<string, unknown>, type: string): boolean {
  const t = node['@type'];
  return Array.isArray(t) ? t.includes(type) : t === type;
}

function asString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return decodeEntities(value.trim());
  if (typeof value === 'number') return String(value);
  return undefined;
}

function firstString(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    for (const item of value) {
      const s = asString(item) ?? (item && typeof item === 'object' ? asString((item as Record<string, unknown>).url) : undefined);
      if (s) return s;
    }
    return undefined;
  }
  if (value && typeof value === 'object') return asString((value as Record<string, unknown>).url);
  return asString(value);
}

function availabilityToStock(value: unknown): boolean | undefined {
  const s = asString(value)?.toLowerCase() ?? '';
  if (!s) return undefined;
  if (s.includes('outofstock') || s.includes('soldout') || s.includes('discontinued')) return false;
  if (s.includes('instock') || s.includes('limitedavailability') || s.includes('preorder')) return true;
  return undefined;
}

function productFromJsonLd(node: Record<string, unknown>, pageUrl: string): KnowledgeProduct | null {
  const name = asString(node.name);
  if (!name) return null;
  const offersRaw = node.offers;
  const offers = (Array.isArray(offersRaw) ? offersRaw[0] : offersRaw) as Record<string, unknown> | undefined;
  let price: number | undefined;
  let currencyCode: string | undefined;
  let stock: boolean | undefined;
  if (offers && typeof offers === 'object') {
    price =
      parseAmount(String(offers.price ?? offers.lowPrice ?? '')) ??
      (typeof offers.price === 'number' ? offers.price : undefined) ??
      undefined;
    currencyCode = asString(offers.priceCurrency)?.toUpperCase();
    stock = availabilityToStock(offers.availability);
    if (stock === undefined && typeof offers.inventoryLevel === 'object' && offers.inventoryLevel) {
      const level = Number((offers.inventoryLevel as Record<string, unknown>).value);
      if (Number.isFinite(level)) stock = level > 0;
    }
  }
  const size = firstString(node.size);
  return {
    name,
    price,
    currencyCode,
    stock,
    sizes: size ? [size] : undefined,
    description: asString(node.description)?.slice(0, 280),
    tags: [asString(node.category), asString(node.brand && typeof node.brand === 'object' ? (node.brand as Record<string, unknown>).name : node.brand)]
      .filter((t): t is string => Boolean(t)),
    image: absoluteUrl(firstString(node.image), pageUrl),
    url: absoluteUrl(asString(node.url), pageUrl),
    sourceUrl: pageUrl,
    confidence: 0.95,
  };
}

/* ------------------------- cards / microdata ------------------------ */

const STOCK_OUT = /\b(out of stock|sold out|unavailable|agotado|esgotado|স্টক নেই|stock out)\b/i;
const STOCK_IN = /\b(in stock|available now|en stock|em estoque|স্টকে আছে)\b/i;
const SIZE_RE = /\b(size|sizes|talla|tamanho)\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9 ,\/\-]{0,40})/i;

function cleanProductName(raw: string): string | null {
  const name = raw.replace(/\s+/g, ' ').replace(/^[-–—·•|]+|[-–—·•|]+$/g, '').trim();
  if (name.length < 3 || name.length > 90) return null;
  if (/^(home|shop|store|menu|cart|checkout|login|search|sale|new|best sellers?|shipping|delivery|faq|frequently asked questions|contact( us)?|about( us)?|returns?|refund policy|privacy policy|terms( of service)?|payment|my account|wishlist)$/i.test(name)) return null;
  if (/\b(delivery|shipping|shopping|orders?|payment|returns?|refunds?|prices? and offers|help cent(er|re)|track order)\b/i.test(name)) return null;
  if (findPrices(name).length > 0) return null;
  return name;
}

/**
 * Visible product cards: a price with a plausible product name nearby
 * (heading or link text just before it). Deliberately conservative —
 * a missed product is better than an invented one.
 */
function productsFromCards(html: string, pageUrl: string): KnowledgeProduct[] {
  const products: KnowledgeProduct[] = [];
  // Candidate name anchors: headings and links with real text.
  const anchors: Array<{ name: string; index: number; href?: string }> = [];
  const anchorRe = /<(h[1-4]|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  for (const m of html.matchAll(anchorRe)) {
    const name = cleanProductName(stripTags(m[3]));
    if (!name) continue;
    anchors.push({
      name,
      index: m.index ?? 0,
      href: m[1].toLowerCase() === 'a' ? absoluteUrl(attr(`<a ${m[2]}>`, 'href'), pageUrl) : undefined,
    });
  }

  // Search prices in the raw HTML (prices are plain text); replacing each
  // tag with same-length spaces keeps character offsets aligned with anchors.
  const rawPrices = findPrices(decodeEntities(html.replace(/<[^>]+>/g, (tag) => ' '.repeat(tag.length))));
  for (const price of rawPrices) {
    // A delivery/shipping charge is not a product price.
    const before = stripTags(html.slice(Math.max(0, price.index - 90), price.index));
    if (/\b(delivery|shipping)\b[^.]{0,40}$/i.test(before) || /\bfree\b[^.]{0,30}$/i.test(before)) continue;
    // Nearest preceding anchor within a card-sized window.
    let best: (typeof anchors)[number] | undefined;
    for (const anchor of anchors) {
      if (anchor.index < price.index && price.index - anchor.index < 1600) {
        if (!best || anchor.index > best.index) best = anchor;
      }
    }
    if (!best) continue;
    const nextAnchor = anchors.find((a) => a.index > best.index);
    const windowEnd = Math.min(price.index + 260, nextAnchor ? nextAnchor.index : html.length);
    const window = stripTags(html.slice(best.index, windowEnd));
    const stock = STOCK_OUT.test(window) ? false : STOCK_IN.test(window) ? true : undefined;
    const sizeMatch = window.match(SIZE_RE);
    const sizes = sizeMatch
      ? sizeMatch[2].split(/[,\/]/).map((s) => s.trim()).filter((s) => s && s.length <= 12).slice(0, 8)
      : undefined;
    products.push({
      name: best.name,
      price: price.amount,
      currencyCode: price.currencyCode,
      stock,
      sizes: sizes && sizes.length > 0 ? sizes : undefined,
      url: best.href,
      sourceUrl: pageUrl,
      confidence: 0.65,
    });
  }
  return products;
}

function productsFromMicrodata(html: string, pageUrl: string): KnowledgeProduct[] {
  const products: KnowledgeProduct[] = [];
  const blocks = html.split(/itemtype\s*=\s*["'][^"']*schema\.org\/Product["']/i).slice(1);
  for (const block of blocks) {
    const chunk = block.slice(0, 4000);
    const nameMatch = chunk.match(/itemprop\s*=\s*["']name["'][^>]*>([\s\S]*?)</i) ??
      chunk.match(/itemprop\s*=\s*["']name["'][^>]*content\s*=\s*["']([^"']+)["']/i);
    const name = nameMatch ? cleanProductName(stripTags(nameMatch[1])) : null;
    if (!name) continue;
    const priceMatch = chunk.match(/itemprop\s*=\s*["']price["'][^>]*content\s*=\s*["']([^"']+)["']/i) ??
      chunk.match(/itemprop\s*=\s*["']price["'][^>]*>([\s\S]*?)</i);
    const price = priceMatch ? parseAmount(stripTags(priceMatch[1])) ?? undefined : undefined;
    const currencyMatch = chunk.match(/itemprop\s*=\s*["']priceCurrency["'][^>]*content\s*=\s*["']([^"']+)["']/i);
    const availMatch = chunk.match(/itemprop\s*=\s*["']availability["'][^>]*(?:content|href)\s*=\s*["']([^"']+)["']/i);
    products.push({
      name,
      price,
      currencyCode: currencyMatch?.[1]?.toUpperCase(),
      stock: availabilityToStock(availMatch?.[1]),
      sourceUrl: pageUrl,
      confidence: 0.9,
    });
  }
  return products;
}

function productFromOg(html: string, pageUrl: string): KnowledgeProduct | null {
  const type = metaContent(html, 'og:type')?.toLowerCase() ?? '';
  const amount = metaContent(html, 'product:price:amount') ?? metaContent(html, 'og:price:amount');
  if (!type.includes('product') && !amount) return null;
  const name = cleanProductName(metaContent(html, 'og:title') ?? '');
  if (!name) return null;
  return {
    name,
    price: amount ? parseAmount(amount) ?? undefined : undefined,
    currencyCode: (metaContent(html, 'product:price:currency') ?? metaContent(html, 'og:price:currency'))?.toUpperCase(),
    stock: availabilityToStock(metaContent(html, 'product:availability') ?? metaContent(html, 'og:availability')),
    description: metaContent(html, 'og:description')?.slice(0, 280),
    image: absoluteUrl(metaContent(html, 'og:image'), pageUrl),
    url: absoluteUrl(metaContent(html, 'og:url'), pageUrl) ?? pageUrl,
    sourceUrl: pageUrl,
    confidence: 0.85,
  };
}

/* --------------------- store facts from text ------------------------ */

const PAYMENT_PATTERNS: Array<[RegExp, string]> = [
  [/\bcash on delivery\b|\bCOD\b/i, 'Cash on Delivery'],
  [/\b(visa|mastercard|credit card|debit card|card payment)\b|\baccept(?:s|ed)?\b[^.]{0,60}\bcard\b/i, 'Card'],
  [/\bpaypal\b/i, 'PayPal'],
  [/\bapple pay\b/i, 'Apple Pay'],
  [/\bgoogle pay\b/i, 'Google Pay'],
  [/\bUPI\b/, 'UPI'],
  [/\bPix\b/, 'Pix'],
  [/\bbKash\b/i, 'bKash'],
  [/\bNagad\b/i, 'Nagad'],
  [/\bRocket\b/, 'Rocket'],
  [/\bbank transfer\b/i, 'Bank Transfer'],
  [/\bM-?Pesa\b/i, 'M-Pesa'],
  [/\bKlarna\b/i, 'Klarna'],
  [/\bStripe\b/i, 'Stripe'],
];

function sentencesWith(text: string, keywords: RegExp, max = 3): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && s.length <= 260 && keywords.test(s))
    .slice(0, max);
}

function extractDelivery(text: string): Pick<PageFacts, 'deliveryCharge' | 'freeAbove' | 'deliveryTime' | 'deliveryNote'> {
  const out: Pick<PageFacts, 'deliveryCharge' | 'freeAbove' | 'deliveryTime' | 'deliveryNote'> = {};
  // Judge each price by its local context. Whole-page sentence splitting
  // fails when nav, product grids, tables and footer run together:
  // "Delivery charge is $5" and "Inside Dhaka $1.50" (under a Charge
  // heading) are charges; nav "Shipping … Serum $24" is not.
  const keywordRe = /\b(delivery|shipping|envío|entrega|frete|ডেলিভারি)\b/gi;
  const windows: string[] = [];
  for (const m of text.matchAll(keywordRe)) {
    const start = Math.max(0, (m.index ?? 0) - 40);
    windows.push(text.slice(start, start + 420));
    if (windows.length >= 16) break;
  }
  for (const window of windows) {
    for (const price of findPrices(window)) {
      const before = window.slice(Math.max(0, price.index - 110), price.index);
      const after = window.slice(price.index, price.index + 50);
      const chargeContext =
        /(delivery|shipping|envío|entrega|frete|ডেলিভারি)\s+(charge|fee|cost|is|:)/i.test(before) ||
        /\b(charge|fee|cost)\s*(is|:)?\s*$/i.test(before) ||
        (/\b(inside|outside|express|standard)\b[^.]{0,32}$/i.test(before) &&
          /(delivery|shipping|charge)/i.test(window));
      const freeContext =
        /\b(free|gratis|grátis|ফ্রি)\b[^.]{0,40}$/i.test(before) ||
        /^[^\s.]{1,14}\s+(or more\s+|and over\s+)?(ship\s+|delivery\s+|shipping\s+)?(is\s+)?free\b/i.test(after);
      if (freeContext && out.freeAbove === undefined) {
        out.freeAbove = price.amount;
      } else if (chargeContext && !freeContext && out.deliveryCharge === undefined) {
        out.deliveryCharge = price.amount;
      }
    }
    if (!out.deliveryTime) {
      const time = window.match(/\b(\d+\s*[-–]\s*\d+|\d+)\s*(business\s*|working\s*)?(days?|hours?|দিন)\b/i);
      if (time) out.deliveryTime = time[0];
    }
    if (!out.deliveryNote) {
      const sentence = window
        .split(/(?<=[.!?])\s+/)
        .find((part) => /delivery|shipping/i.test(part) && !/skip to content/i.test(part) && part.trim().length >= 12 && part.trim().length <= 200);
      if (sentence) out.deliveryNote = sentence.trim();
    }
    if (out.deliveryCharge !== undefined && out.freeAbove !== undefined && out.deliveryTime) break;
  }
  return out;
}

function extractFaqs(html: string, pageUrl: string): KnowledgeFaq[] {
  const faqs: KnowledgeFaq[] = [];
  for (const block of jsonLdBlocks(html)) {
    for (const node of walkJsonLd(block)) {
      if (!typeIncludes(node, 'Question')) continue;
      const question = asString(node.name);
      const answerNode = node.acceptedAnswer as Record<string, unknown> | undefined;
      const answer = answerNode ? stripTags(asString(answerNode.text) ?? '') : '';
      if (question && question.length <= 200 && answer) faqs.push({ question, answer: answer.slice(0, 500), sourceUrl: pageUrl });
    }
  }
  // Accordion FAQ: <details><summary>Question?</summary><p>Answer</p></details>
  const detailsRe = /<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;
  for (const m of html.matchAll(detailsRe)) {
    const question = stripTags(m[1]);
    const answer = stripTags(m[2]);
    if (question.length >= 8 && question.length <= 160 && answer.length >= 8) {
      faqs.push({ question, answer: answer.slice(0, 500), sourceUrl: pageUrl });
    }
    if (faqs.length >= 20) break;
  }
  if (faqs.length === 0) {
    // Heading-as-question fallback: <h3>Do you deliver…?</h3><p>Yes…</p>
    const re = /<h[2-4]\b[^>]*>([\s\S]*?\?)\s*<\/h[2-4]>\s*(?:<[^>]+>\s*)*<p\b[^>]*>([\s\S]*?)<\/p>/gi;
    for (const m of html.matchAll(re)) {
      const question = stripTags(m[1]);
      const answer = stripTags(m[2]);
      if (question.length >= 8 && question.length <= 160 && answer.length >= 8 && !/good for:|found in:/i.test(question)) {
        faqs.push({ question, answer: answer.slice(0, 500), sourceUrl: pageUrl });
      }
      if (faqs.length >= 20) break;
    }
  }
  return faqs;
}

export function extractWhatsapp(html: string): string | undefined {
  const patterns = [
    /wa\.me\/(\+?\d{7,15})/i,
    /api\.whatsapp\.com\/send\?[^"'\s]*phone=(\+?\d{7,15})/i,
    /whatsapp:\/\/send\?[^"'\s]*phone=(\+?\d{7,15})/i,
    /chat\.whatsapp\.com\/([A-Za-z0-9]{10,})/, // group invite — not a number, ignore below
  ];
  for (let i = 0; i < 3; i++) {
    const m = html.match(patterns[i]);
    if (m) return `+${m[1].replace(/\D/g, '')}`;
  }
  return undefined;
}

const INTERESTING_PATH =
  /(product|shop|store|collection|catalog|category|shipping|delivery|payment|faq|contact|about|returns|policy|checkout|menu|price)/i;

export function extractLinks(html: string, pageUrl: string): string[] {
  const links = new Set<string>();
  let origin: string;
  try {
    origin = new URL(pageUrl).origin;
  } catch {
    return [];
  }
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const href = m[1] ?? m[2];
    if (!href || href.startsWith('#') || /^(mailto|tel|javascript):/i.test(href)) continue;
    const abs = absoluteUrl(decodeEntities(href), pageUrl);
    if (!abs) continue;
    try {
      const u = new URL(abs);
      if (u.origin !== origin) continue;
      if (/\.(png|jpe?g|gif|svg|webp|css|js|pdf|zip|mp4|ico)$/i.test(u.pathname)) continue;
      u.hash = '';
      links.add(u.toString());
    } catch {
      continue;
    }
  }
  return [...links].sort((a, b) => Number(INTERESTING_PATH.test(b)) - Number(INTERESTING_PATH.test(a)));
}

/* --------------------------- page facts ----------------------------- */

export function extractPageFacts(html: string, pageUrl: string): PageFacts {
  const warnings: string[] = [];
  const text = stripTags(html);
  const title = stripTags(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');

  let storeName =
    metaContent(html, 'og:site_name') ??
    metaContent(html, 'application-name') ??
    undefined;

  const products: KnowledgeProduct[] = [];
  let address: string | undefined;
  let hours: string | undefined;
  let email: string | undefined;
  let phone: string | undefined;

  for (const block of jsonLdBlocks(html)) {
    for (const node of walkJsonLd(block)) {
      if (typeIncludes(node, 'Product')) {
        const p = productFromJsonLd(node, pageUrl);
        if (p) products.push(p);
      }
      if (
        typeIncludes(node, 'Organization') ||
        typeIncludes(node, 'Store') ||
        typeIncludes(node, 'LocalBusiness') ||
        typeIncludes(node, 'OnlineStore')
      ) {
        storeName = storeName ?? asString(node.name);
        email = email ?? asString(node.email);
        phone = phone ?? asString(node.telephone);
        hours = hours ?? firstString(node.openingHours);
        const addr = node.address as Record<string, unknown> | string | undefined;
        if (!address && addr) {
          address =
            typeof addr === 'string'
              ? addr
              : [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode, addr.addressCountry]
                  .map((v) => asString(v))
                  .filter(Boolean)
                  .join(', ') || undefined;
        }
      }
      if (typeIncludes(node, 'WebSite')) storeName = storeName ?? asString(node.name);
    }
  }

  products.push(...productsFromMicrodata(html, pageUrl));
  const og = productFromOg(html, pageUrl);
  if (og) products.push(og);
  products.push(...productsFromCards(html, pageUrl));

  if (!storeName && title) {
    // "Trail Shoes — Northwind Store" / "Northwind Store | Home" → keep the
    // shortest plausible brand segment; the owner can correct it.
    const generic = /^(home|shop|store|shipping|delivery|faq|contact( us)?|about( us)?|cart|checkout|products?|collections?)$/i;
    const parts = title
      .split(/\s*[|–—-]\s*/)
      .map((p) => p.trim())
      .filter((p) => p && !generic.test(p));
    storeName = parts.sort((a, b) => a.length - b.length)[0];
    if (storeName && storeName.length > 60) storeName = undefined;
  }

  const whatsapp = extractWhatsapp(html);
  if (!phone) {
    const tel = html.match(/href\s*=\s*["']tel:(\+?[\d\s-]{7,})["']/i);
    if (tel) phone = tel[1].replace(/[\s-]/g, '');
  }
  if (!email) {
    const mail = html.match(/href\s*=\s*["']mailto:([^"'?]+)["']/i) ?? text.match(/[\w.+-]+@[\w-]+\.[\w.]+/);
    if (mail) email = mail[1] ?? mail[0];
  }
  if (!hours) {
    const range = text.match(
      /\b(mon|tue|wed|thu|fri|sat|sun)(day)?\s*[-–—]\s*(mon|tue|wed|thu|fri|sat|sun)(day)?,?\s*\d{1,2}(:\d{2})?\s*(am|pm)?\s*[-–—]\s*\d{1,2}(:\d{2})?\s*(am|pm)?/i,
    );
    if (range) {
      hours = range[0];
    } else {
      const h = sentencesWith(text, /\b(open|opening hours|horario|horário)\b/i, 1)[0];
      if (h && /\d{1,2}(:\d{2})?\s*(am|pm)/i.test(h)) hours = h.slice(0, 120);
    }
  }

  const payments = PAYMENT_PATTERNS.filter(([re]) => re.test(text)).map(([, label]) => label);
  const delivery = extractDelivery(text);
  const faqs = extractFaqs(html, pageUrl);

  const currencyCodes = products.map((p) => p.currencyCode).filter(Boolean) as string[];
  const currencyCode = currencyCodes.sort(
    (a, b) => currencyCodes.filter((c) => c === b).length - currencyCodes.filter((c) => c === a).length,
  )[0];

  if (products.length === 0 && text.length < 200) {
    warnings.push('Page has very little readable text — it may need JavaScript to render.');
  }

  return {
    url: pageUrl,
    storeName,
    products: dedupeProducts(products),
    whatsapp,
    phone,
    email,
    address,
    hours,
    currencyCode,
    currency: currencySymbol(currencyCode),
    ...delivery,
    payments,
    faqs,
    links: extractLinks(html, pageUrl),
    warnings,
  };
}

export function dedupeProducts(products: KnowledgeProduct[]): KnowledgeProduct[] {
  const byKey = new Map<string, KnowledgeProduct>();
  for (const p of products) {
    const key = p.name.trim().toLowerCase().replace(/\s+/g, ' ');
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, p);
      continue;
    }
    // Higher confidence wins; fill gaps from the other sighting.
    const [winner, loser] = p.confidence > existing.confidence ? [p, existing] : [existing, p];
    byKey.set(key, {
      ...loser,
      ...winner,
      price: winner.price ?? loser.price,
      stock: winner.stock ?? loser.stock,
      sizes: winner.sizes ?? loser.sizes,
      variants: winner.variants ?? loser.variants,
      description: winner.description ?? loser.description,
      image: winner.image ?? loser.image,
      url: winner.url ?? loser.url,
      tags: [...new Set([...(winner.tags ?? []), ...(loser.tags ?? [])])],
    });
  }
  return [...byKey.values()];
}

/** Knowledge from a single page's HTML (used by the zero-config widget). */
export function knowledgeFromHtml(html: string, pageUrl: string): ChatlyKnowledge {
  const facts = extractPageFacts(html, pageUrl);
  return factsToKnowledge([facts], pageUrl);
}

export function factsToKnowledge(pages: PageFacts[], sourceUrl: string): ChatlyKnowledge {
  const first = <K extends keyof PageFacts>(key: K): PageFacts[K] | undefined =>
    pages.find((p) => p[key] !== undefined && p[key] !== '')?.[key];

  const products = dedupeProducts(pages.flatMap((p) => p.products));
  const payments = [...new Set(pages.flatMap((p) => p.payments))];
  // Merge delivery facts across pages: banner may give free-above, the
  // shipping page the charge and time. First defined value wins per field.
  const deliveryPage = pages.find(
    (p) => p.deliveryCharge !== undefined || p.freeAbove !== undefined || p.deliveryTime || p.deliveryNote,
  );
  const deliveryCharge = first('deliveryCharge');
  const freeAbove = first('freeAbove');
  const deliveryTime = first('deliveryTime');
  const deliveryNote =
    pages.find((p) => p.deliveryCharge !== undefined && p.deliveryNote)?.deliveryNote ??
    deliveryPage?.deliveryNote;
  const currencyCode =
    first('currencyCode') ?? products.find((p) => p.currencyCode)?.currencyCode;

  return summarizeKnowledge({
    version: 1,
    scannedAt: new Date().toISOString(),
    sourceUrl,
    store: {
      name: first('storeName'),
      nameSourceUrl: pages.find((p) => p.storeName)?.url,
      whatsapp: first('whatsapp'),
      phone: first('phone'),
      email: first('email'),
      address: first('address'),
      hours: first('hours'),
      currencyCode,
      currency: currencySymbol(currencyCode),
    },
    products,
    delivery: deliveryPage
      ? {
          charge: deliveryCharge,
          freeAbove,
          time: deliveryTime,
          note: deliveryNote,
          sourceUrl: deliveryPage.url,
        }
      : undefined,
    payments,
    paymentsSourceUrl: pages.find((p) => p.payments.length > 0)?.url,
    faqs: pages.flatMap((p) => p.faqs).slice(0, 40),
    pagesScanned: pages.map((p) => p.url),
    warnings: [
      ...new Set(
        pages
          .flatMap((p) => p.warnings)
          // A small shipping/FAQ page is not a JS-rendering problem when
          // products were learned fine.
          .filter((w) => products.length === 0 || !w.startsWith('Page has very little')),
      ),
    ],
  });
}

/**
 * Read the page the widget is sitting on. Products added to the page later
 * are picked up on the next load / chat open — no config to update.
 */
export function extractKnowledgeFromDocument(doc: Document = document): ChatlyKnowledge {
  const html = doc.documentElement?.outerHTML ?? '';
  return knowledgeFromHtml(html, doc.location?.href ?? '');
}
