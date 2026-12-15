/**
 * Chatly store scanner (Node entry: `chatly-widget/scan`).
 *
 * Paste a store link; Chatly reads the site — homepage, sitemap, product
 * pages, shipping/payment/FAQ/contact pages — and learns the store name,
 * products, prices, stock, delivery, payment methods and WhatsApp number
 * from the site itself. Nobody types 50–60 products into a config file.
 *
 * Safety: http/https only, private/loopback/link-local/metadata addresses
 * are blocked (including after DNS resolution and on every redirect),
 * response size and time are capped, page count is bounded, and only
 * same-origin pages are followed.
 */

import { lookup } from 'node:dns/promises';
import { extractPageFacts, factsToKnowledge, type PageFacts } from './extract';
import type { ChatlyKnowledge } from './knowledge';

export type { ChatlyKnowledge, KnowledgeProduct, KnowledgeFaq } from './knowledge';
export { knowledgeToConfig, mergeKnowledge } from './knowledge';
export { extractPageFacts, knowledgeFromHtml } from './extract';

export interface ScanOptions {
  /** Max pages to fetch, homepage included. Default 25, hard cap 60. */
  maxPages?: number;
  /** Per-request timeout in ms. Default 8000. */
  timeoutMs?: number;
  /** Max bytes per response. Default 2 MB. */
  maxBytes?: number;
  /** Parallel page fetches. Default 4. */
  concurrency?: number;
  /**
   * Allow private/loopback addresses. For local development and tests only —
   * never enable this on a public server.
   */
  allowPrivate?: boolean;
  /** Injectable fetch (tests). Defaults to global fetch. */
  fetchFn?: typeof fetch;
  /** Injectable DNS lookup (tests). */
  lookupFn?: (hostname: string) => Promise<Array<{ address: string }>>;
  userAgent?: string;
}

export class ScanError extends Error {
  code: 'invalid_url' | 'blocked' | 'fetch_failed' | 'not_html' | 'too_large' | 'timeout';
  constructor(code: ScanError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

/* ------------------------------ SSRF guard ----------------------------- */

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let n = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const v = Number(part);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

function ipv4In(ip: number, base: string, bits: number): boolean {
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) return false;
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ip & mask) === (baseInt & mask);
}

export function isPrivateAddress(address: string): boolean {
  const ip = address.trim().toLowerCase();
  if (ip === '::1' || ip === '::') return true;
  if (ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd')) {
    // link-local + unique-local IPv6 (coarse but safe)
    if (/^f[cd][0-9a-f]{2}:/.test(ip) || ip.startsWith('fe80:')) return true;
  }
  const v4 = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  const n = ipv4ToInt(v4);
  if (n === null) return false;
  return (
    ipv4In(n, '0.0.0.0', 8) ||
    ipv4In(n, '10.0.0.0', 8) ||
    ipv4In(n, '100.64.0.0', 10) ||
    ipv4In(n, '127.0.0.0', 8) ||
    ipv4In(n, '169.254.0.0', 16) || // link-local, incl. cloud metadata 169.254.169.254
    ipv4In(n, '172.16.0.0', 12) ||
    ipv4In(n, '192.0.0.0', 24) ||
    ipv4In(n, '192.0.2.0', 24) ||
    ipv4In(n, '192.168.0.0', 16) ||
    ipv4In(n, '198.18.0.0', 15) ||
    ipv4In(n, '198.51.100.0', 24) ||
    ipv4In(n, '203.0.113.0', 24) ||
    ipv4In(n, '224.0.0.0', 4) ||
    ipv4In(n, '240.0.0.0', 4)
  );
}

const BLOCKED_HOSTNAMES = new Set(['localhost', 'metadata.google.internal', 'metadata.google']);

export async function assertPublicUrl(
  url: URL,
  opts: Pick<ScanOptions, 'allowPrivate' | 'lookupFn'> = {},
): Promise<void> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ScanError('blocked', `Only http and https URLs can be scanned (got ${url.protocol}).`);
  }
  if (opts.allowPrivate) return;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new ScanError('blocked', `Refusing to scan internal host: ${host}`);
  }
  if (isPrivateAddress(host)) {
    throw new ScanError('blocked', `Refusing to scan private address: ${host}`);
  }
  // Resolve and check every address — a public name can point inside.
  const lookupFn =
    opts.lookupFn ??
    (async (hostname: string) => lookup(hostname, { all: true, verbatim: true }));
  let addresses: Array<{ address: string }>;
  try {
    addresses = await lookupFn(host);
  } catch {
    throw new ScanError('fetch_failed', `Could not resolve ${host}. Check the store link and try again.`);
  }
  for (const { address } of addresses) {
    if (isPrivateAddress(address)) {
      throw new ScanError('blocked', `${host} resolves to a private address (${address}); refusing to scan.`);
    }
  }
}

/* ------------------------------- fetching ------------------------------ */

interface FetchedPage {
  url: string;
  html: string;
  contentType: string;
}

async function fetchPage(
  startUrl: string,
  opts: Required<Pick<ScanOptions, 'timeoutMs' | 'maxBytes'>> & ScanOptions,
): Promise<FetchedPage> {
  const fetchFn = opts.fetchFn ?? fetch;
  let current = startUrl;
  for (let redirect = 0; redirect <= 5; redirect++) {
    const url = new URL(current);
    await assertPublicUrl(url, opts);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
    let response: Response;
    try {
      response = await fetchFn(current, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'user-agent': opts.userAgent ?? 'ChatlyBot/0.2 (+https://www.npmjs.com/package/chatly)',
          accept: 'text/html,application/xhtml+xml,application/xml,text/xml;q=0.9,*/*;q=0.5',
        },
      });
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof ScanError) throw err;
      const timedOut = err instanceof Error && err.name === 'AbortError';
      throw new ScanError(
        timedOut ? 'timeout' : 'fetch_failed',
        timedOut
          ? `Timed out reading ${current} after ${opts.timeoutMs}ms.`
          : `Could not fetch ${current}. The site may be down or blocking scanners.`,
      );
    }
    clearTimeout(timer);

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) throw new ScanError('fetch_failed', `Redirect without a destination at ${current}.`);
      current = new URL(location, current).toString();
      continue;
    }
    if (!response.ok) {
      throw new ScanError('fetch_failed', `${current} answered HTTP ${response.status}.`);
    }
    const contentType = response.headers.get('content-type') ?? '';
    if (!/(text\/html|application\/xhtml|application\/xml|text\/xml|text\/plain)/i.test(contentType)) {
      throw new ScanError('not_html', `${current} is not a web page (${contentType || 'unknown type'}).`);
    }
    const declared = Number(response.headers.get('content-length') ?? 0);
    if (declared > opts.maxBytes) {
      throw new ScanError('too_large', `${current} is larger than ${opts.maxBytes} bytes; skipping.`);
    }
    const html = await readCapped(response, opts.maxBytes, current);
    return { url: current, html, contentType };
  }
  throw new ScanError('fetch_failed', `Too many redirects starting at ${startUrl}.`);
}

async function readCapped(response: Response, maxBytes: number, url: string): Promise<string> {
  if (!response.body) {
    const text = await response.text();
    if (text.length > maxBytes) throw new ScanError('too_large', `${url} is too large; skipping.`);
    return text;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new ScanError('too_large', `${url} is larger than ${maxBytes} bytes; skipping.`);
    }
    chunks.push(value);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(
    chunks.reduce((acc, c) => {
      const next = new Uint8Array(acc.length + c.length);
      next.set(acc);
      next.set(c, acc.length);
      return next;
    }, new Uint8Array(0)),
  );
}

/* ------------------------------- sitemap ------------------------------- */

export function parseSitemap(xml: string): string[] {
  const urls: string[] = [];
  for (const m of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
    urls.push(m[1].replace(/&amp;/g, '&'));
  }
  return urls;
}

const PAGE_PRIORITY =
  /(product|shop|store|collection|catalog|category|shipping|delivery|payment|faq|contact|about|returns|policy|menu|price)/i;

function prioritize(urls: string[], origin: string): string[] {
  const seen = new Set<string>();
  const sameOrigin: string[] = [];
  for (const raw of urls) {
    try {
      const u = new URL(raw);
      if (u.origin !== origin) continue;
      if (/\.(png|jpe?g|gif|svg|webp|css|js|pdf|zip|mp4|ico|xml)$/i.test(u.pathname)) continue;
      u.hash = '';
      const key = u.toString();
      if (!seen.has(key)) {
        seen.add(key);
        sameOrigin.push(key);
      }
    } catch {
      continue;
    }
  }
  return sameOrigin.sort((a, b) => {
    const score = (u: string) => (PAGE_PRIORITY.test(u) ? 0 : 1);
    return score(a) - score(b) || a.length - b.length;
  });
}

/* -------------------------------- scan --------------------------------- */

export function normalizeStoreUrl(input: string): URL {
  const trimmed = input.trim();
  if (!trimmed) throw new ScanError('invalid_url', 'Paste your store link first.');
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new ScanError('invalid_url', `"${input}" does not look like a store link. Try something like yourstore.com.`);
  }
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') {
    throw new ScanError('invalid_url', `"${input}" does not look like a store link. Try something like yourstore.com.`);
  }
  return url;
}

export async function scanStore(input: string, options: ScanOptions = {}): Promise<ChatlyKnowledge> {
  const start = normalizeStoreUrl(input);
  const opts = {
    ...options,
    maxPages: Math.min(Math.max(options.maxPages ?? 25, 1), 60),
    timeoutMs: options.timeoutMs ?? 8000,
    maxBytes: options.maxBytes ?? 2_000_000,
    concurrency: Math.min(Math.max(options.concurrency ?? 4, 1), 8),
  };

  const home = await fetchPage(start.toString(), opts);
  const origin = new URL(home.url).origin;
  const pages: PageFacts[] = [extractPageFacts(home.html, home.url)];
  const warnings: string[] = [];
  const visited = new Set<string>([home.url]);

  // Discover more pages: sitemap(s) first, then links from pages we read.
  const queue: string[] = [];
  const enqueue = (urls: string[]) => {
    for (const u of prioritize(urls, origin)) {
      if (!visited.has(u) && !queue.includes(u)) queue.push(u);
    }
  };

  const sitemapCandidates = [
    new URL('/sitemap.xml', origin).toString(),
    new URL('sitemap.xml', home.url.endsWith('/') ? home.url : `${home.url}/`).toString(),
  ];
  for (const sitemapUrl of [...new Set(sitemapCandidates)]) {
    if (queue.length >= opts.maxPages) break;
    try {
      const sitemap = await fetchPage(sitemapUrl, opts);
      const locs = parseSitemap(sitemap.html).map((loc) => { try { return new URL(loc, sitemap.url).toString(); } catch { return loc; } });
      const nested = locs.filter((u) => /\.xml($|\?)/i.test(u)).slice(0, 3);
      enqueue(locs.filter((u) => !/\.xml($|\?)/i.test(u)));
      for (const nestedUrl of nested) {
        try {
          const child = await fetchPage(nestedUrl, opts);
          enqueue(parseSitemap(child.html).map((loc) => { try { return new URL(loc, child.url).toString(); } catch { return loc; } }));
        } catch {
          // A broken child sitemap should not fail the scan.
        }
      }
      if (locs.length > 0) break;
    } catch {
      // No sitemap — link discovery below still works.
    }
  }
  enqueue(pages[0].links);

  while (queue.length > 0 && pages.length < opts.maxPages) {
    const batch = queue.splice(0, Math.min(opts.concurrency, opts.maxPages - pages.length));
    const results = await Promise.allSettled(
      batch.map(async (url) => {
        visited.add(url);
        const page = await fetchPage(url, opts);
        return extractPageFacts(page.html, page.url);
      }),
    );
    for (const result of results) {
      if (result.status === 'fulfilled') {
        pages.push(result.value);
        if (pages.length < opts.maxPages) enqueue(result.value.links);
      } else if (result.reason instanceof ScanError && result.reason.code === 'blocked') {
        warnings.push(result.reason.message);
      }
      // Other per-page failures are partial results, not scan failures.
    }
  }

  const knowledge = factsToKnowledge(pages, home.url);
  knowledge.warnings = [...new Set([...knowledge.warnings, ...warnings])];
  if (knowledge.summary.products === 0) {
    knowledge.warnings.push(
      "No products could be read from this site. It may render products with JavaScript only, or hide them behind a login. Chatly will honestly say it does not know until products are readable.",
    );
  }
  // WhatsApp is optional: if the site shares a number we use it for leads;
  // if not, Chatly simply answers honestly without asking for one.
  return knowledge;
}

/** One-paragraph human summary, e.g. for CLI/MCP/demo output. */
export function summarizeScan(k: ChatlyKnowledge): string {
  const bits: string[] = [];
  bits.push(
    `Chatly read ${k.summary.pages} page${k.summary.pages === 1 ? '' : 's'} of ${k.store.name ?? k.sourceUrl} and learned ${k.summary.products} product${k.summary.products === 1 ? '' : 's'} (${k.summary.pricedProducts} with prices)`,
  );
  if (k.summary.hasDelivery) bits.push('delivery info');
  if (k.summary.hasPayments) bits.push(`payment methods (${k.payments.join(', ')})`);
  if (k.summary.faqs > 0) bits.push(`${k.summary.faqs} FAQ answers`);
  bits.push(k.summary.hasWhatsapp ? `WhatsApp ${k.store.whatsapp}` : 'no WhatsApp number on the site (optional — Chatly works without it)');
  return bits.join(', ') + '.';
}
