import { useEffect, useMemo, useRef, useState } from 'react';
import { Chatly, knowledgeToConfig } from 'chatly-widget';
import type { ChatlyConfig, ChatlyKnowledge, ChatlyLanguage, ChatlyTheme, ShopProduct } from 'chatly-widget';
import { MCP_PACKAGE_NAME, PACKAGE_NAME, PRODUCT_NAME } from './brand';

const GITHUB = 'https://github.com/Aiman03-del/chatly';
const NPM = 'https://www.npmjs.com/package/chatly-widget';
const INSTALL = `npm install ${PACKAGE_NAME}`;

const SAMPLE_PRODUCTS: ShopProduct[] = [
  { name: 'Trail Running Shoes', price: 89, stock: 20, sizes: ['42', '43', '44', '45'], tags: ['shoes', 'running', 'sneakers'] },
  { name: 'Canvas Backpack', price: 59, stock: 8, variants: ['Olive', 'Sand', 'Black'], tags: ['bag', 'backpack'] },
  { name: 'Insulated Steel Bottle', price: 24, stock: 64, variants: ['750ml', '1L'], tags: ['bottle', 'flask'] },
  { name: 'Merino Wool Hoodie', price: 74, stock: 12, sizes: ['S', 'M', 'L', 'XL'], tags: ['hoodie', 'jacket'] },
];

const THEMES: Array<{ id: ChatlyTheme; label: string; swatch: string }> = [
  { id: 'ink', label: 'Ink', swatch: '#e4572e' },
  { id: 'cream', label: 'Warm Cream', swatch: '#9a3b26' },
  { id: 'green', label: 'Deep Green', swatch: '#1d5c3f' },
];

const LANGUAGES: Array<{ id: ChatlyLanguage; label: string }> = [
  { id: 'auto', label: 'Auto-detect' },
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
  { id: 'pt', label: 'Português' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'bn', label: 'বাংলা' },
];

type ScanState =
  | { kind: 'idle' }
  | { kind: 'scanning'; url: string }
  | { kind: 'done'; knowledge: ChatlyKnowledge }
  | { kind: 'error'; message: string };

function LogoMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function useCopy(text: string) {
  const [state, setState] = useState<'idle' | 'done' | 'error'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('done');
    } catch {
      setState('error');
    }
    window.setTimeout(() => setState('idle'), 2200);
  };
  return { state, copy };
}

function CopyInstall() {
  const { state, copy } = useCopy(INSTALL);
  return (
    <div className="install">
      <code>
        <span className="install-prompt" aria-hidden="true">$</span> {INSTALL}
      </code>
      <button type="button" onClick={copy} aria-label="Copy install command">
        {state === 'done' ? 'Copied ✓' : state === 'error' ? 'Select & copy' : 'Copy'}
      </button>
    </div>
  );
}

/** Static dark widget mock for the hero — the real widget is bottom-right. */
function WidgetMock() {
  return (
    <div className="widget-mock" aria-hidden="true">
      <div className="widget-head">
        <span className="widget-avatar">G</span>
        <span className="widget-title">
          <strong>Glow Skin Co</strong>
          <small>
            <i className="dot" /> Replies instantly, day or night
          </small>
        </span>
        <span className="widget-close">×</span>
      </div>
      <div className="widget-body">
        <p className="msg msg-bot">Hello! Welcome to Glow Skin Co. Ask about prices, stock, delivery — anything.</p>
        <p className="msg msg-user">How much is the Vitamin C serum?</p>
        <p className="msg msg-bot">Vitamin C Brightening Serum: $24. In stock.</p>
        <p className="msg msg-user">¿Cuánto cuesta el envío?</p>
        <p className="msg msg-bot">El envío cuesta $5. Gratis en pedidos desde $75.</p>
      </div>
      <div className="widget-chips">
        <span>What do you sell?</span>
        <span>Delivery charge?</span>
        <span>Cash on delivery?</span>
      </div>
      <div className="widget-input">
        <span>Ask about price, stock, delivery…</span>
        <span className="widget-send">➤</span>
      </div>
      <p className="widget-foot">Answers from the store&rsquo;s own price list · No guessing</p>
    </div>
  );
}

const CODE_TABS = [
  {
    id: 'react',
    label: 'React / Next.js',
    code: `npm install chatly-widget

import { Chatly } from 'chatly-widget';

export default function Layout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Chatly />
      </body>
    </html>
  );
}

// No props required. Chatly reads the page it sits on,
// so products added next month are picked up automatically.`,
  },
  {
    id: 'vanilla',
    label: 'Plain HTML',
    code: `<!-- Any website, no build step -->
<script src="https://unpkg.com/chatly-widget/dist/chatly.global.js"></script>
<script>
  Chatly.mount();
</script>

<!-- Full-site knowledge, generated ahead of time:
     npx chatly-widget scan yourstore.com \\
       --out public/chatly.knowledge.json -->`,
  },
  {
    id: 'mcp',
    label: 'MCP server',
    code: `// Cursor / Claude Code / any MCP client
{
  "mcpServers": {
    "chatly": {
      "command": "npx",
      "args": ["chatly-mcp"]
    }
  }
}

// Then ask your coding tool:
// "Scan my store and install Chatly."`,
  },
] as const;

export default function App() {
  const [chatOpen, setChatOpen] = useState(false);
  const [storeUrl, setStoreUrl] = useState('');
  const [scan, setScan] = useState<ScanState>({ kind: 'idle' });
  const [whatsapp, setWhatsapp] = useState('');
  const [theme, setTheme] = useState<ChatlyTheme>('ink');
  const [language, setLanguage] = useState<ChatlyLanguage>('auto');
  const [openFaq, setOpenFaq] = useState(0);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [codeTab, setCodeTab] = useState<(typeof CODE_TABS)[number]['id']>('react');

  const [shopName, setShopName] = useState('Northwind Store');
  const [currency, setCurrency] = useState('$');
  const [products, setProducts] = useState<ShopProduct[]>(SAMPLE_PRODUCTS);
  const [faqText, setFaqText] = useState(
    'Do you gift wrap? | Yes, gift wrapping is free on every order.\nCan I exchange a size? | Yes — size exchanges are free within 30 days.',
  );

  // Custom FAQs from the advanced editor: one "Question | Answer" per line.
  const customFaqs = useMemo(
    () =>
      faqText
        .split('\n')
        .map((line) => {
          const sep = line.indexOf('|');
          if (sep === -1) return null;
          const question = line.slice(0, sep).trim();
          const answer = line.slice(sep + 1).trim();
          return question && answer ? { question, answer } : null;
        })
        .filter((f): f is { question: string; answer: string } => f !== null),
    [faqText],
  );

  const knowledge = scan.kind === 'done' ? scan.knowledge : null;

  const config: ChatlyConfig = useMemo(() => {
    const base: ChatlyConfig = knowledge
      ? knowledgeToConfig(knowledge, { whatsapp: whatsapp.trim() || undefined, theme, language })
      : {
          shopName: shopName.trim() || 'My Store',
          tagline: 'Replies instantly, day or night',
          whatsapp: whatsapp.trim() || undefined,
          currency,
          theme,
          language,
          address: '214 Pine Street, Portland',
          hours: 'Mon–Sat, 9am–9pm',
          delivery: { charge: 5, freeAbove: 75, time: '2-3 days' },
          payments: ['Card', 'Cash on Delivery', 'UPI', 'Pix'],
          products,
        };
    return {
      ...base,
      // Hand-written FAQs sit alongside any learned from the site.
      faqs: customFaqs.length > 0 ? [...(base.faqs ?? []), ...customFaqs] : base.faqs,
      colorScheme: 'dark' as const,
      accentColor: '#e4572e',
    };
  }, [knowledge, whatsapp, theme, language, shopName, currency, products, customFaqs]);

  const runScan = async (rawUrl: string) => {
    const url = rawUrl.trim();
    if (!url) {
      setScan({ kind: 'error', message: 'Paste your store link first — for example yourstore.com.' });
      return;
    }
    setScan({ kind: 'scanning', url });
    try {
      const response = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = (await response.json().catch(() => null)) as
        | { knowledge?: ChatlyKnowledge; error?: string }
        | null;
      if (!response.ok || !data?.knowledge) {
        setScan({
          kind: 'error',
          message: data?.error ?? 'Chatly could not read that store. Check the link and try again.',
        });
        return;
      }
      setScan({ kind: 'done', knowledge: data.knowledge });
      setWhatsapp(data.knowledge.store.whatsapp ?? '');
      setChatOpen(true);
    } catch {
      setScan({ kind: 'error', message: 'The scan could not run. Check your connection and try again.' });
    }
  };

  const trySampleStore = () => {
    const url = `${window.location.origin}/sample-store/index.html`;
    setStoreUrl(url);
    void runScan(url);
  };

  const autoScanned = useRef(false);
  useEffect(() => {
    if (autoScanned.current) return;
    if (new URLSearchParams(window.location.search).get('demo') === 'sample') {
      autoScanned.current = true;
      trySampleStore();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const installCode = useMemo(() => {
    const props: string[] = [];
    if (knowledge) props.push(`siteUrl="${knowledge.sourceUrl.replace(/\/$/, '')}"`);
    if (whatsapp.trim() && whatsapp.trim() !== knowledge?.store.whatsapp) {
      props.push(`whatsapp="${whatsapp.trim()}"`);
    }
    if (theme !== 'cream') props.push(`theme="${theme}"`);
    const propText = props.length > 0 ? ` ${props.join(' ')}` : '';
    return [
      INSTALL,
      '',
      `import { Chatly } from '${PACKAGE_NAME}';`,
      '',
      'export function StoreChat() {',
      `  return <Chatly${propText} />;`,
      '}',
      '',
      '// That is the whole setup. Chatly reads your store itself —',
      '// products, prices, delivery, payment — and keeps itself updated.',
      knowledge
        ? '// Full-site knowledge: npx chatly-widget scan ' +
          knowledge.sourceUrl.replace(/^https?:\/\//, '').replace(/\/$/, '') +
          ' --out public/chatly.knowledge.json'
        : '// Full-site knowledge: npx chatly-widget scan yourstore.com --out public/chatly.knowledge.json',
    ].join('\n');
  }, [knowledge, whatsapp, theme]);

  const installCopy = useCopy(installCode);
  const tabCopy = useCopy(CODE_TABS.find((t) => t.id === codeTab)?.code ?? '');

  const updateProduct = (index: number, patch: Partial<ShopProduct>) => {
    setProducts((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  const learnedBits = knowledge
    ? [
        `${knowledge.summary.products} products (${knowledge.summary.pricedProducts} with prices)`,
        knowledge.summary.hasDelivery ? 'delivery info' : null,
        knowledge.summary.hasPayments ? `payment: ${knowledge.payments.join(', ')}` : null,
        knowledge.summary.faqs > 0 ? `${knowledge.summary.faqs} FAQ answers` : null,
        knowledge.summary.hasWhatsapp
          ? 'WhatsApp found on the site'
          : 'no WhatsApp on the site — that is fine, it is optional',
      ].filter(Boolean)
    : [];

  const faqs = [
    {
      q: 'Do I have to type my products into a config?',
      a: 'No — that is the whole point. Paste your store link and Chatly reads the site itself: store name, products, prices, stock, delivery, payment and FAQ. Install it at the start of a project, before products are even decided; products added later are picked up automatically because the widget re-reads the page.',
    },
    {
      q: 'Is WhatsApp required?',
      a: 'No, never. If your website shares a WhatsApp or business number anywhere, Chatly detects it and uses it for lead handoff. If there is no number, Chatly does not ask for one — unknown questions get an honest answer plus any contact route found on the site.',
    },
    {
      q: 'Is it really free? Where is the catch?',
      a: 'There is no catch and no bill. Chatly is open source under the MIT license. Answers are worked out in the customer’s browser from your own site’s data, so there is no AI API to pay for and no server to run.',
    },
    {
      q: 'Will it invent prices or promise stock I don’t have?',
      a: 'No. Chatly only answers from facts it read on your site, each with its source page. If something is not on the site, it says it doesn’t know instead of guessing.',
    },
    {
      q: 'What if my site needs JavaScript to show products?',
      a: 'Then a plain scan may miss some products — Chatly will tell you honestly how much it learned. Stores with product schema (JSON-LD), server-rendered pages or a sitemap scan best. You can re-run the scan any time products or prices change.',
    },
    {
      q: 'Which languages does it answer in?',
      a: 'English, Spanish, Portuguese, Hindi and Bangla (including Banglish) out of the box, auto-detected per message. Your product names and prices stay exactly as your site shows them.',
    },
    {
      q: 'What is the MCP server for?',
      a: `If you build with Claude Code, Cursor or a similar AI coding tool, ${MCP_PACKAGE_NAME} lets the tool scan your store and write the one-line install for you. It is a helper for developers — your customers never see it.`,
    },
  ];

  return (
    <div className="page">
      <header className="nav">
        <a className="brand" href="#top" aria-label={`${PRODUCT_NAME} home`}>
          <span className="brand-mark">
            <LogoMark />
          </span>
          {PRODUCT_NAME}
        </a>
        <nav className="nav-links" aria-label="Main">
          <a href="#try">Live demo</a>
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
          <a href={NPM}>npm</a>
          <a className="nav-gh" href={GITHUB}>
            GitHub
          </a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="badge">v0.3.0</span> {PACKAGE_NAME} · MIT · no API key
            </p>
            <h1>
              A chat widget that
              <br />
              reads your store.
            </h1>
            <p className="lede">
              Paste your store link. {PRODUCT_NAME} scans products, prices, stock, delivery and
              payment from the site itself and answers customers in five languages. Zero config
              catalogue. Zero invented prices.
            </p>
            <div className="terminal" aria-hidden="true">
              <div className="terminal-bar">
                <span />
                <span />
                <span />
                <em>terminal</em>
              </div>
              <pre>{`$ npm install chatly-widget
$ npx chatly-widget scan yourstore.com
✓ learned 62 products · delivery · FAQ
✓ WhatsApp found — leads on`}</pre>
            </div>
            <CopyInstall />
            <div className="hero-actions">
              <a className="btn btn-primary" href="#try">
                Live demo
              </a>
              <button type="button" className="btn" onClick={() => setChatOpen(true)}>
                Open the chat
              </button>
              <a className="btn" href={GITHUB}>
                GitHub
              </a>
            </div>
          </div>
          <div className="hero-visual">
            <WidgetMock />
          </div>
        </section>

        <section className="strip" aria-label="Package facts">
          <span>~20 KB gzip</span>
          <span>React 17+</span>
          <span>Script-tag build</span>
          <span>MCP server included</span>
          <span>5 languages</span>
          <span>MIT</span>
        </section>

        <section className="section" id="try">
          <div className="section-head">
            <p className="section-eyebrow">{'// live demo'}</p>
            <h2>Paste your store link. Watch it learn.</h2>
            <p>
              This is the real scanner, running now. It reads public pages only — homepage,
              sitemap, product, shipping and FAQ — then the chat below answers from what it found.
              Nobody types 50 products into a config file.
            </p>
          </div>

          <form
            className="scan-form"
            onSubmit={(e) => {
              e.preventDefault();
              void runScan(storeUrl);
            }}
          >
            <label className="sr-only" htmlFor="store-url">
              Your store link
            </label>
            <input
              id="store-url"
              className="scan-input"
              placeholder="yourstore.com"
              inputMode="url"
              autoComplete="url"
              value={storeUrl}
              onChange={(e) => setStoreUrl(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-large" disabled={scan.kind === 'scanning'}>
              {scan.kind === 'scanning' ? 'Reading your store…' : 'Read my store'}
            </button>
          </form>
          <p className="scan-hint">
            No store handy?{' '}
            <button type="button" className="link-btn" onClick={trySampleStore}>
              Try the sample skincare store
            </button>{' '}
            — 12 products, read live.
          </p>
          {scan.kind === 'scanning' && (
            <p className="scan-status" role="status">
              Reading {scan.url} — homepage, sitemap, product, shipping and FAQ pages…
            </p>
          )}
          {scan.kind === 'error' && (
            <p className="scan-error" role="alert">
              {scan.message}
            </p>
          )}
          {knowledge && (
            <div className="learned" role="status">
              <strong>
                Chatly learned {knowledge.store.name ?? 'your store'} from {knowledge.summary.pages}{' '}
                page{knowledge.summary.pages === 1 ? '' : 's'}:
              </strong>{' '}
              {learnedBits.join(' · ')}. Open the chat and ask about a product.
              {knowledge.warnings.length > 0 && (
                <span className="learned-notes"> {knowledge.warnings.join(' ')}</span>
              )}
            </div>
          )}

          <div className="playground">
            <div className="panel">
              <h3 className="panel-title">Your store, as Chatly sees it</h3>
              {knowledge ? (
                <>
                  <ul className="learned-list">
                    <li>
                      <strong>Store:</strong> {knowledge.store.name ?? knowledge.sourceUrl}
                    </li>
                    <li>
                      <strong>Products learned:</strong> {knowledge.summary.products} (
                      {knowledge.summary.pricedProducts} with prices) from {knowledge.summary.pages} pages
                    </li>
                    <li>
                      <strong>Delivery:</strong>{' '}
                      {knowledge.delivery
                        ? [
                            knowledge.delivery.charge !== undefined
                              ? `${config.currency}${knowledge.delivery.charge}`
                              : null,
                            knowledge.delivery.freeAbove !== undefined
                              ? `free over ${config.currency}${knowledge.delivery.freeAbove}`
                              : null,
                            knowledge.delivery.time,
                          ]
                            .filter(Boolean)
                            .join(' · ') || knowledge.delivery.note
                        : 'not found on the site'}
                    </li>
                    <li>
                      <strong>Payment:</strong> {knowledge.payments.join(', ') || 'not found on the site'}
                    </li>
                    <li>
                      <strong>WhatsApp:</strong>{' '}
                      {knowledge.store.whatsapp
                        ? `${knowledge.store.whatsapp} (found on the site)`
                        : 'none on the site — optional, Chatly works without it'}
                    </li>
                  </ul>
                  {knowledge.products.length > 0 && (
                    <div className="learned-products" aria-label="Products Chatly learned">
                      {knowledge.products.slice(0, 8).map((p) => (
                        <span className="learned-chip" key={p.name}>
                          {p.name}
                          {typeof p.price === 'number' ? ` · ${config.currency}${p.price}` : ''}
                        </span>
                      ))}
                      {knowledge.products.length > 8 && (
                        <span className="learned-chip">+{knowledge.products.length - 8} more</span>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="empty-note">
                  Paste your store link above and Chatly will read it live. Until then, the chat
                  is answering for a small sample store.
                </p>
              )}

              <div className="field-row">
                <label>
                  WhatsApp number <span className="optional">(optional)</span>
                  <input
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    inputMode="tel"
                    placeholder="Only if your site doesn't show one"
                  />
                </label>
                <label>
                  Answer language
                  <select value={language} onChange={(e) => setLanguage(e.target.value as ChatlyLanguage)}>
                    {LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <fieldset className="theme-field">
                <legend>Widget theme</legend>
                <div className="theme-row">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={theme === t.id ? 'theme-btn theme-btn-active' : 'theme-btn'}
                      aria-pressed={theme === t.id}
                      onClick={() => setTheme(t.id)}
                    >
                      <span className="swatch" style={{ background: t.swatch }} aria-hidden="true" />
                      {t.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="panel-actions">
                <button type="button" className="btn btn-primary" onClick={() => setChatOpen(true)}>
                  Open the chat
                </button>
                <button
                  type="button"
                  className="link-btn"
                  aria-expanded={showAdvanced}
                  onClick={() => setShowAdvanced((v) => !v)}
                >
                  {showAdvanced ? 'Hide manual config' : 'Advanced: manual config'}
                </button>
              </div>

              {showAdvanced && (
                <div className="advanced">
                  <p className="empty-note">
                    Manual config is the old way and stays supported — but you should not need
                    it. Products belong on your website, not in a config file.
                  </p>
                  <div className="field-row">
                    <label>
                      Store name
                      <input value={shopName} onChange={(e) => setShopName(e.target.value)} />
                    </label>
                    <label>
                      Currency
                      <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                        {['$', '€', '£', '₹', 'R$', '৳'].map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="product-rows">
                    {products.map((p, i) => (
                      <div className="product-row" key={i}>
                        <input
                          aria-label={`Product ${i + 1} name`}
                          value={p.name}
                          onChange={(e) => updateProduct(i, { name: e.target.value })}
                        />
                        <input
                          aria-label={`Product ${i + 1} price`}
                          type="number"
                          min="0"
                          value={p.price}
                          onChange={(e) => updateProduct(i, { price: Number(e.target.value) || 0 })}
                        />
                        <input
                          aria-label={`Product ${i + 1} stock`}
                          type="number"
                          min="0"
                          value={typeof p.stock === 'number' ? p.stock : ''}
                          placeholder="stock"
                          onChange={(e) =>
                            updateProduct(i, {
                              stock: e.target.value === '' ? undefined : Number(e.target.value),
                            })
                          }
                        />
                        <button
                          type="button"
                          className="remove-btn"
                          aria-label={`Remove ${p.name}`}
                          onClick={() => setProducts((prev) => prev.filter((_, j) => j !== i))}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="field-row">
                    <label className="faq-field">
                      Custom FAQs <span className="optional">(one per line: Question | Answer)</span>
                      <textarea
                        rows={4}
                        value={faqText}
                        onChange={(e) => setFaqText(e.target.value)}
                        placeholder={'Do you gift wrap? | Yes, gift wrapping is free.'}
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="panel code-panel">
              <div className="code-head">
                <h3>Your install code</h3>
                <button type="button" className="btn btn-small" onClick={installCopy.copy}>
                  {installCopy.state === 'done'
                    ? 'Copied ✓'
                    : installCopy.state === 'error'
                      ? 'Copy failed — select it manually'
                      : 'Copy code'}
                </button>
              </div>
              <pre className="code" tabIndex={0} aria-label="Install code">
                {installCode}
              </pre>
              <p className="code-note">
                Plain HTML works too: one script tag, then <code>Chatly.mount()</code>. Building
                with Claude Code or Cursor? The <code>{MCP_PACKAGE_NAME}</code> server scans your
                store and writes this code for you.
              </p>
            </div>
          </div>
        </section>

        <section className="section" id="how">
          <div className="section-head">
            <p className="section-eyebrow">{'// how it works'}</p>
            <h2>Live on your store in three steps</h2>
          </div>
          <ol className="steps">
            <li>
              <span className="step-num">01</span>
              <h3>Install</h3>
              <p>
                <code>npm install {PACKAGE_NAME}</code> and render <code>&lt;Chatly /&gt;</code> —
                or one script tag on any website. Add it at project start, before products exist.
              </p>
            </li>
            <li>
              <span className="step-num">02</span>
              <h3>Chatly reads your store</h3>
              <p>
                Products, prices, delivery, payment, FAQ — learned from the site itself. For
                full-site knowledge, run <code>npx chatly-widget scan yourstore.com</code>.
              </p>
            </li>
            <li>
              <span className="step-num">03</span>
              <h3>Customers get answers</h3>
              <p>
                Instant answers day or night, in their language. Hard questions go to your
                WhatsApp when your site shares one — otherwise an honest answer and your contact
                route.
              </p>
            </li>
          </ol>
        </section>

        <section className="section" id="features">
          <div className="section-head">
            <p className="section-eyebrow">{'// features'}</p>
            <h2>Built for the questions customers actually ask</h2>
            <p>Not a general chatbot. A store assistant that knows your catalogue because it read your store.</p>
          </div>
          <div className="feature-grid">
            {[
              ['Reads your site itself', 'Homepage, sitemap, product, shipping and FAQ pages — products, prices, stock, delivery and payment are learned from the site, never typed into config.'],
              ['Install before products exist', 'Add it at project start like icons or animation. Products decided later are picked up automatically; the widget re-reads the page on every visit.'],
              ['Never invents a price', 'Every fact carries its source page. Unknown questions get an honest answer — and a WhatsApp handoff only when your site shares a number.'],
              ['WhatsApp optional, never demanded', 'Number on the site? Chatly finds and uses it. No number? It works without it and never asks your customers for one.'],
              ['Five languages built in', 'English, Spanish, Portuguese, Hindi and Bangla, auto-detected per message. Prices stay exactly as your site shows them.'],
              ['Also an MCP server', `${MCP_PACKAGE_NAME} lets Cursor or Claude Code scan a store and install Chatly for you, in one step. No API key, no monthly bill.`],
              ['Remembers the conversation', 'Ask about a serum, then "how much is it?" — Chatly knows which product you mean, in every language it speaks.'],
              ['Recommends like a shopkeeper', '"For dry skin, which one?" gets matching products from your catalogue, with prices and stock.'],
              ['Understands budgets', '"What do you have under $20?" lists what fits, cheapest first — and honestly names the cheapest when nothing fits.'],
              ['Compares products', 'Two products side by side: price, stock, sizes and description, with the factual difference stated plainly.'],
              ['Orders inside the chat', 'Name, address and phone collected in chat, then sent to your WhatsApp as a ready order summary.'],
              ['Two questions at once', '"Price and delivery charge?" gets both answers. Typos like "delivry" are understood too.'],
            ].map(([title, body]) => (
              <article className="feature" key={title}>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section" id="code">
          <div className="section-head">
            <p className="section-eyebrow">{'// the entire integration'}</p>
            <h2>One component. That is the whole setup.</h2>
          </div>
          <div className="code-tabs" role="tablist" aria-label="Install examples">
            {CODE_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={codeTab === t.id}
                className={codeTab === t.id ? 'code-tab code-tab-active' : 'code-tab'}
                onClick={() => setCodeTab(t.id)}
              >
                {t.label}
              </button>
            ))}
            <button type="button" className="btn btn-small code-tab-copy" onClick={tabCopy.copy}>
              {tabCopy.state === 'done' ? 'Copied ✓' : tabCopy.state === 'error' ? 'Select & copy' : 'Copy'}
            </button>
          </div>
          <pre className="code code-block" tabIndex={0} aria-label="Code example">
            {CODE_TABS.find((t) => t.id === codeTab)?.code}
          </pre>
        </section>

        <section className="section">
          <div className="compare">
            <h3>{PRODUCT_NAME} vs paid chat tools</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col"></th>
                    <th scope="col">{PRODUCT_NAME}</th>
                    <th scope="col">Paid chat tools</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Price</th>
                    <td>Free, open source</td>
                    <td>Monthly subscription, per seat or per chat</td>
                  </tr>
                  <tr>
                    <th scope="row">Setup</th>
                    <td>One line — it reads your store itself</td>
                    <td>Dashboard, training, integrations, typed catalogues</td>
                  </tr>
                  <tr>
                    <th scope="row">API key / account</th>
                    <td>None needed</td>
                    <td>Account, keys, usage limits</td>
                  </tr>
                  <tr>
                    <th scope="row">Your product data</th>
                    <td>Read from your own site, stays yours</td>
                    <td>Uploaded to their servers</td>
                  </tr>
                  <tr>
                    <th scope="row">Answers</th>
                    <td>Only from your site — never invented</td>
                    <td>Generated, can hallucinate prices</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="section" id="faq">
          <div className="section-head">
            <p className="section-eyebrow">{'// faq'}</p>
            <h2>Questions, answered honestly</h2>
          </div>
          <div className="faq-list">
            {faqs.map((f, i) => (
              <div className="faq" key={f.q}>
                <button
                  type="button"
                  className="faq-q"
                  aria-expanded={openFaq === i}
                  onClick={() => setOpenFaq(openFaq === i ? -1 : i)}
                >
                  {f.q}
                  <span aria-hidden="true">{openFaq === i ? '−' : '+'}</span>
                </button>
                {openFaq === i && <p className="faq-a">{f.a}</p>}
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-brand">
          <span className="brand-mark">
            <LogoMark />
          </span>
          <span>{PRODUCT_NAME}</span>
        </div>
        <p>
          Free and open source under the MIT license. Built for stores everywhere — the ones
          answering &ldquo;price?&rdquo; at midnight.
        </p>
        <nav className="footer-links" aria-label="Footer">
          <a href={NPM}>npm · {PACKAGE_NAME}</a>
          <a href="https://www.npmjs.com/package/chatly-mcp">npm · {MCP_PACKAGE_NAME}</a>
          <a href={GITHUB}>GitHub</a>
          <a href={`${GITHUB}#readme`}>Docs</a>
        </nav>
        <p className="footer-small">
          The sample store is fictional. Scanning reads public pages only and respects size,
          time and page limits.
        </p>
      </footer>

      <Chatly config={config} open={chatOpen} onOpenChange={setChatOpen} />
    </div>
  );
}
