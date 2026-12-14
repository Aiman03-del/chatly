import { describe, expect, it } from 'vitest';
import { extractPageFacts, knowledgeFromHtml } from './extract';
import { knowledgeToConfig } from './knowledge';
import { answerQuestion } from './engine';
import {
  assertPublicUrl,
  isPrivateAddress,
  normalizeStoreUrl,
  parseSitemap,
  scanStore,
  ScanError,
} from './scan';

/** A 60-product skincare store, the case Siam described: nobody types this. */
function skincareStoreHtml(count = 60): string {
  const names = [
    'Vitamin C Serum', 'Hyaluronic Acid Moisturizer', 'Gentle Foaming Cleanser',
    'Retinol Night Cream', 'SPF 50 Sunscreen', 'Niacinamide Toner',
    'Ceramide Barrier Cream', 'AHA Exfoliating Toner', 'Rose Water Mist',
    'Clay Purifying Mask',
  ];
  const products = Array.from({ length: count }, (_, i) => ({
    '@type': 'Product',
    name: `${names[i % names.length]} ${Math.floor(i / names.length) + 1}`,
    description: 'Dermatologist tested skincare.',
    offers: {
      '@type': 'Offer',
      price: (12 + i).toFixed(2),
      priceCurrency: 'USD',
      availability: i % 7 === 0 ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
    },
  }));
  const cards = products
    .map(
      (p) => `<article class="card"><h3>${p.name}</h3><p class="price">$${p.offers.price}</p></article>`,
    )
    .join('\n');
  return `<!doctype html><html><head>
    <title>Glow Skin Co — Skincare that works</title>
    <meta property="og:site_name" content="Glow Skin Co" />
    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': products })}</script>
    </head><body>
    <header><a href="https://wa.me/15551234567">Chat on WhatsApp</a></header>
    <main>${cards}</main>
    <footer>Delivery charge is $5. Free delivery on orders over $75. It usually takes 2-3 days.
    We accept Card, Cash on Delivery and PayPal. Email hello@glowskin.example</footer>
    </body></html>`;
}

describe('scanner extraction', () => {
  it('learns a 60-product skincare store without anyone typing a catalogue', () => {
    const knowledge = knowledgeFromHtml(skincareStoreHtml(60), 'https://glowskin.example/');
    expect(knowledge.store.name).toBe('Glow Skin Co');
    expect(knowledge.summary.products).toBe(60);
    expect(knowledge.summary.pricedProducts).toBe(60);
    expect(knowledge.store.whatsapp).toBe('+15551234567');
    expect(knowledge.delivery?.charge).toBe(5);
    expect(knowledge.delivery?.freeAbove).toBe(75);
    expect(knowledge.delivery?.time).toContain('2-3 days');
    expect(knowledge.payments).toEqual(expect.arrayContaining(['Card', 'Cash on Delivery', 'PayPal']));
    expect(knowledge.products[0].confidence).toBeGreaterThan(0.9);
    expect(knowledge.products[0].sourceUrl).toBe('https://glowskin.example/');
  });

  it('answers from scanned knowledge, and never invents', () => {
    const config = knowledgeToConfig(knowledgeFromHtml(skincareStoreHtml(60), 'https://glowskin.example/'));
    const price = answerQuestion('How much is the Vitamin C Serum 1?', config);
    expect(price.text).toContain('$12');
    const unknown = answerQuestion('Do you sell bicycles?', config);
    expect(unknown.intent).toBe('unknown');
    expect(unknown.text).toContain("don't have that information");
    expect(unknown.offerLead).toBe(true); // WhatsApp was found on the site
  });

  it('extracts product cards without schema markup', () => {
    const html = `<html><head><title>Northwind Store</title></head><body>
      <div class="card"><h3>Trail Running Shoes</h3><span>$89</span><p>In stock · Size: 42, 43, 44</p></div>
      <div class="card"><h3>Canvas Backpack</h3><span>€59.50</span><p>Out of stock</p></div>
      </body></html>`;
    const facts = extractPageFacts(html, 'https://northwind.example/');
    const shoes = facts.products.find((p) => p.name === 'Trail Running Shoes');
    expect(shoes?.price).toBe(89);
    expect(shoes?.stock).toBe(true);
    expect(shoes?.sizes).toEqual(expect.arrayContaining(['42', '43']));
    const bag = facts.products.find((p) => p.name === 'Canvas Backpack');
    expect(bag?.price).toBe(59.5);
    expect(bag?.currencyCode).toBe('EUR');
    expect(bag?.stock).toBe(false);
  });

  it('does not turn nav/shipping text into products or a delivery charge', () => {
    const html = `<html><head><title>Glow Skin Co</title></head><body>
      <nav><a href="/shipping">Shipping</a> <a href="/faq">FAQ</a></nav>
      <div class="card"><h3>Vitamin C Serum</h3><span>$24</span><p>In stock</p></div>
      <footer>Delivery charge is $5. Free delivery on orders over $75.</footer>
      </body></html>`;
    const knowledge = knowledgeFromHtml(html, 'https://glow.example/');
    expect(knowledge.products.map((p) => p.name)).toEqual(['Vitamin C Serum']);
    expect(knowledge.delivery?.charge).toBe(5);
    expect(knowledge.delivery?.freeAbove).toBe(75);
  });

  it('detects WhatsApp from wa.me and api.whatsapp.com links', () => {
    expect(
      knowledgeFromHtml('<a href="https://api.whatsapp.com/send?phone=8801538288739">Order</a>', 'https://x.example/')
        .store.whatsapp,
    ).toBe('+8801538288739');
    expect(knowledgeFromHtml('<p>No chat here</p>', 'https://x.example/').store.whatsapp).toBeUndefined();
  });

  it('extracts FAQ schema and answers from it', () => {
    const html = `<html><head><title>Store</title>
      <script type="application/ld+json">${JSON.stringify({
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Do you deliver outside the city?',
            acceptedAnswer: { '@type': 'Answer', text: 'Yes, we deliver nationwide within 3-5 days.' },
          },
        ],
      })}</script></head><body><h1>Store</h1></body></html>`;
    const config = knowledgeToConfig(knowledgeFromHtml(html, 'https://x.example/faq'));
    const answer = answerQuestion('Do you deliver outside the city?', config);
    expect(answer.text).toContain('nationwide');
  });

  it('WhatsApp is optional: no number means no asking, honest fallback with site contact', () => {
    const html = `<html><head><title>Quiet Store</title></head><body>
      <div><h3>Soap Bar</h3><span>$6</span></div>
      <footer>Contact us at hello@quiet.example</footer></body></html>`;
    const config = knowledgeToConfig(knowledgeFromHtml(html, 'https://quiet.example/'));
    expect(config.whatsapp).toBeUndefined();
    const unknown = answerQuestion('Do you sell bicycles?', config);
    expect(unknown.offerLead).toBe(false);
    expect(unknown.text).toContain("don't have that information");
    expect(unknown.text).not.toMatch(/whatsapp/i);
    expect(unknown.text).toContain('hello@quiet.example');
    const order = answerQuestion('How do I order the Soap Bar?', config);
    expect(order.text).not.toMatch(/whatsapp/i);
  });
});

describe('sitemap + crawl', () => {
  it('parses sitemap locations', () => {
    expect(parseSitemap('<urlset><url><loc>https://a.example/products</loc></url></urlset>')).toEqual([
      'https://a.example/products',
    ]);
  });

  it('crawls homepage + sitemap pages with an injected fetch', async () => {
    const pages: Record<string, { body: string; type: string }> = {
      'https://glowskin.example/': { body: skincareStoreHtml(12), type: 'text/html' },
      'https://glowskin.example/sitemap.xml': {
        body: `<urlset>
          <url><loc>https://glowskin.example/shipping</loc></url>
          <url><loc>https://glowskin.example/faq</loc></url>
          <url><loc>https://other.example/evil</loc></url>
        </urlset>`,
        type: 'application/xml',
      },
      'https://glowskin.example/shipping': {
        body: '<html><head><title>Shipping</title></head><body><p>Delivery charge is $4. Orders arrive in 1-2 days.</p></body></html>',
        type: 'text/html',
      },
      'https://glowskin.example/faq': {
        body: `<html><head><title>FAQ</title></head><body>
          <h3>Are your products cruelty free?</h3><p>Yes, every product is cruelty free and vegan.</p>
          </body></html>`,
        type: 'text/html',
      },
    };
    const fetchFn = (async (input: string | URL) => {
      const url = String(input);
      const page = pages[url];
      if (!page) return new Response('not found', { status: 404 });
      return new Response(page.body, { status: 200, headers: { 'content-type': page.type } });
    }) as typeof fetch;

    const knowledge = await scanStore('glowskin.example', {
      fetchFn,
      lookupFn: async () => [{ address: '93.184.216.34' }],
    });
    expect(knowledge.summary.products).toBe(12);
    expect(knowledge.summary.pages).toBeGreaterThanOrEqual(3);
    expect(knowledge.pagesScanned).not.toContain('https://other.example/evil');
    expect(knowledge.faqs[0]?.question).toContain('cruelty free');
  });

  it('normalizes bare domains and rejects junk', () => {
    expect(normalizeStoreUrl('yourstore.com').toString()).toBe('https://yourstore.com/');
    expect(() => normalizeStoreUrl('not a url')).toThrow(ScanError);
    expect(() => normalizeStoreUrl('')).toThrow(ScanError);
  });
});

describe('SSRF protection', () => {
  it('flags private, loopback and metadata addresses', () => {
    for (const ip of ['127.0.0.1', '10.0.0.5', '192.168.1.1', '172.16.0.9', '169.254.169.254', '::1', 'fe80::1']) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ['93.184.216.34', '8.8.8.8', '1.1.1.1']) {
      expect(isPrivateAddress(ip), ip).toBe(false);
    }
  });

  it('blocks localhost, private IPs, metadata host and non-http schemes', async () => {
    await expect(assertPublicUrl(new URL('http://localhost:3000/'))).rejects.toMatchObject({ code: 'blocked' });
    await expect(assertPublicUrl(new URL('http://127.0.0.1/'))).rejects.toMatchObject({ code: 'blocked' });
    await expect(assertPublicUrl(new URL('http://169.254.169.254/latest/meta-data/'))).rejects.toMatchObject({
      code: 'blocked',
    });
    await expect(assertPublicUrl(new URL('file:///etc/passwd'))).rejects.toMatchObject({ code: 'blocked' });
    await expect(
      assertPublicUrl(new URL('https://sneaky.example/'), {
        lookupFn: async () => [{ address: '192.168.0.10' }],
      }),
    ).rejects.toMatchObject({ code: 'blocked' });
  });

  it('scanStore refuses a private target before fetching', async () => {
    let fetched = false;
    const fetchFn = (async () => {
      fetched = true;
      return new Response('<html></html>', { headers: { 'content-type': 'text/html' } });
    }) as typeof fetch;
    await expect(scanStore('http://127.0.0.1:8080/', { fetchFn })).rejects.toMatchObject({ code: 'blocked' });
    expect(fetched).toBe(false);
  });
});
