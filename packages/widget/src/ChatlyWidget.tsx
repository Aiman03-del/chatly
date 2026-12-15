import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { answerQuestion, defaultChips, formatPrice, isInStock, whatsappLink } from './engine';
import { extractKnowledgeFromDocument } from './extract';
import { knowledgeToConfig, mergeKnowledge, type ChatlyKnowledge } from './knowledge';
import type {
  ShopAnswer,
  ChatlyConfig,
  ChatlyLanguage,
  ChatlyTheme,
  ChatContext,
  ShopProduct,
} from './types';
import { ensureChatlyStyles } from './styles';

interface Message {
  id: number;
  role: 'user' | 'shop';
  text: string;
  answer?: ShopAnswer;
}

export interface ChatlyWidgetProps {
  /**
   * Manual config (advanced). Omit it and Chatly reads the page it sits on:
   * store name, products, prices, delivery, payment and WhatsApp are learned
   * from the site itself, so products added later are picked up on load.
   */
  config?: ChatlyConfig;
  /**
   * Full-site knowledge from `npx chatly-widget scan <url>` (chatly.knowledge.json),
   * as an object or a URL to fetch it from.
   */
  knowledge?: ChatlyKnowledge | string;
  /** Alias for a knowledge JSON URL. */
  knowledgeUrl?: string;
  /**
   * Your store URL. Chatly loads `<siteUrl>/chatly.knowledge.json` (produce
   * it with `npx chatly-widget scan <url>`) and merges it with what the current
   * page shows, so fresh prices on the page win.
   */
  siteUrl?: string;
  /** WhatsApp number override — only needed when the site doesn't show one. */
  whatsapp?: string;
  theme?: ChatlyTheme;
  language?: ChatlyLanguage;
  /** Re-read the current page each time the chat opens. Default true in zero-config mode. */
  refreshOnOpen?: boolean;
  /** Controlled open state. Omit for uncontrolled. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function isKnowledge(value: unknown): value is ChatlyKnowledge {
  return Boolean(
    value &&
      typeof value === 'object' &&
      (value as ChatlyKnowledge).version === 1 &&
      Array.isArray((value as ChatlyKnowledge).products),
  );
}

let nextId = 1;

const UNANSWERED_KEY = 'chatly:unanswered';
const UNANSWERED_LIMIT = 100;

/**
 * Record a question the engine (and the optional onUnknown hook) could not
 * answer, so the shop owner can review it and add an FAQ. Local only —
 * a callback plus a capped localStorage list. No network calls.
 */
function logUnanswered(question: string, config: ChatlyConfig): void {
  try {
    config.onUnanswered?.(question);
  } catch {
    // A broken owner callback must not break the chat.
  }
  try {
    const raw = window.localStorage.getItem(UNANSWERED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const entries = Array.isArray(parsed) ? parsed : [];
    entries.push({ question, at: new Date().toISOString(), shopName: config.shopName });
    window.localStorage.setItem(
      UNANSWERED_KEY,
      JSON.stringify(entries.slice(-UNANSWERED_LIMIT)),
    );
  } catch {
    // Storage unavailable (private mode, SSR, quota) — skip silently.
  }
}

function ChatIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m22 2-7 20-4-9-9-4Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M22 2 11 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ProductCard({ product, config }: { product: ShopProduct; config: ChatlyConfig }) {
  const currency = config.currency ?? '$';
  const stock = isInStock(product);
  const options = [...(product.sizes ?? []), ...(product.variants ?? [])];
  const [added, setAdded] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (addedTimer.current) clearTimeout(addedTimer.current);
    },
    [],
  );

  const addToCart = () => {
    if (!config.onAddToCart) return;
    try {
      config.onAddToCart(product);
    } catch {
      // A broken cart hook must not break the chat.
      return;
    }
    setAdded(true);
    if (addedTimer.current) clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAdded(false), 2000);
  };

  const showWhatsappOrder = Boolean(config.whatsapp) && stock !== false;

  return (
    <div className="ch-card">
      {product.image ? <img className="ch-card-img" src={product.image} alt="" loading="lazy" /> : null}
      <div className="ch-card-body">
        <div className="ch-card-top">
          <span className="ch-card-name">{product.name}</span>
          <span className="ch-card-price">{formatPrice(product.price, currency)}</span>
        </div>
        {options.length > 0 && <div className="ch-card-meta">{options.join(' · ')}</div>}
        {stock !== null && (
          <span className={stock ? 'ch-badge ch-badge-in' : 'ch-badge ch-badge-out'}>
            {stock ? 'In stock' : 'Out of stock'}
          </span>
        )}
        {(config.onAddToCart || showWhatsappOrder) && (
          <div className="ch-card-actions">
            {config.onAddToCart && (
              <button
                type="button"
                className={`ch-card-add${added ? ' ch-card-add-done' : ''}`}
                aria-live="polite"
                onClick={addToCart}
              >
                {added ? 'Added ✓' : 'Add to cart'}
              </button>
            )}
            {showWhatsappOrder && config.whatsapp && (
              <a
                className="ch-card-order"
                href={whatsappLink(
                  config.whatsapp,
                  `Hi, I'd like to order ${product.name}. Price: ${formatPrice(product.price, currency)}.`,
                )}
                target="_blank"
                rel="noreferrer"
              >
                Order on WhatsApp
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function LeadForm({ config, message }: { config: ChatlyConfig; message: string }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState(false);
  const nameId = useId();
  const phoneId = useId();

  if (!config.whatsapp) return null;

  const submit = () => {
    const lines = [message];
    if (name.trim()) lines.push(`Name: ${name.trim()}`);
    if (phone.trim()) lines.push(`Phone: ${phone.trim()}`);
    const whatsapp = config.whatsapp;
    if (!whatsapp) return;
    window.open(whatsappLink(whatsapp, lines.join('\n')), '_blank', 'noopener,noreferrer');
    setSent(true);
  };

  return (
    <form
      className="ch-lead"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="ch-lead-row">
        <label className="ch-sr-only" htmlFor={nameId}>
          Your name
        </label>
        <input
          id={nameId}
          className="ch-lead-input"
          placeholder="Your name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <label className="ch-sr-only" htmlFor={phoneId}>
          Phone number
        </label>
        <input
          id={phoneId}
          className="ch-lead-input"
          placeholder="Phone number"
          autoComplete="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      <button type="submit" className="ch-lead-btn">
        {sent ? 'Opened WhatsApp — tap send there' : 'Ask on WhatsApp'}
      </button>
    </form>
  );
}

/**
 * Guided order inside the chat, shown for 'order' intent instead of the
 * generic lead form. With a WhatsApp number the order summary opens in
 * WhatsApp; without one the summary stays in the chat with the store's
 * contact details — the customer is never asked for a WhatsApp number.
 */
function OrderForm({ config, product }: { config: ChatlyConfig; product?: ShopProduct }) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [summary, setSummary] = useState<string[] | null>(null);
  const nameId = useId();
  const addressId = useId();
  const phoneId = useId();
  const currency = config.currency ?? '$';

  if (summary) {
    const contact: string[] = [];
    if (!config.whatsapp) {
      if (config.email) contact.push(`Email: ${config.email}`);
      if (config.phone) contact.push(`Store phone: ${config.phone}`);
      if (config.address) contact.push(`Store address: ${config.address}`);
    }
    return (
      <div className="ch-lead ch-order" role="status">
        <p className="ch-order-done">
          {config.whatsapp
            ? `Thanks${name.trim() ? `, ${name.trim()}` : ''}! We opened WhatsApp with your order — tap send there to confirm.`
            : `Thanks${name.trim() ? `, ${name.trim()}` : ''}! Here is your order summary — please send it to ${config.shopName} to confirm:`}
        </p>
        <div className="ch-order-summary">
          {summary.map((line, i) => (
            <span key={i} className="ch-line">
              {line}
            </span>
          ))}
        </div>
        {contact.length > 0 && (
          <div className="ch-order-contact">
            {contact.map((line, i) => (
              <span key={i} className="ch-line">
                {line}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  const submit = () => {
    const lines = [`Hi ${config.shopName}, I'd like to order:`];
    if (product) lines.push(`${product.name} — ${formatPrice(product.price, currency)}`);
    lines.push(`Name: ${name.trim()}`);
    if (address.trim()) lines.push(`Address: ${address.trim()}`);
    lines.push(`Phone: ${phone.trim()}`);
    if (config.whatsapp) {
      window.open(whatsappLink(config.whatsapp, lines.join('\n')), '_blank', 'noopener,noreferrer');
    }
    setSummary(lines);
  };

  return (
    <form
      className="ch-lead ch-order"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {product && (
        <p className="ch-order-product">
          Ordering: {product.name} — {formatPrice(product.price, currency)}
        </p>
      )}
      <label className="ch-order-label" htmlFor={nameId}>
        Your name
      </label>
      <input
        id={nameId}
        className="ch-lead-input ch-order-input"
        placeholder="Your name"
        autoComplete="name"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <label className="ch-order-label" htmlFor={addressId}>
        Delivery address
      </label>
      <input
        id={addressId}
        className="ch-lead-input ch-order-input"
        placeholder="Delivery address"
        autoComplete="street-address"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
      />
      <label className="ch-order-label" htmlFor={phoneId}>
        Phone number
      </label>
      <input
        id={phoneId}
        className="ch-lead-input ch-order-input"
        placeholder="Phone number"
        autoComplete="tel"
        inputMode="tel"
        required
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <button type="submit" className="ch-lead-btn">
        {config.whatsapp ? 'Send order on WhatsApp' : 'Confirm order'}
      </button>
    </form>
  );
}

export function ChatlyWidget(props: ChatlyWidgetProps) {
  ensureChatlyStyles();
  const { open: openProp, onOpenChange } = props;
  const zeroConfig = !props.config;
  const [learned, setLearned] = useState<ChatlyKnowledge | null>(() =>
    isKnowledge(props.knowledge) ? props.knowledge : null,
  );
  const [pageKnowledge, setPageKnowledge] = useState<ChatlyKnowledge | null>(null);

  // Learn from the page itself — on mount, and again when the chat opens so
  // products/prices added after install are picked up without any config.
  const readPage = useCallback(() => {
    if (typeof document === 'undefined') return;
    try {
      setPageKnowledge(extractKnowledgeFromDocument(document));
    } catch {
      // A page we cannot read still gets the manual/knowledge config.
    }
  }, []);

  useEffect(() => {
    if (zeroConfig) readPage();
  }, [zeroConfig, readPage]);

  useEffect(() => {
    const url =
      props.knowledgeUrl ??
      (typeof props.knowledge === 'string' ? props.knowledge : undefined) ??
      (props.siteUrl
        ? props.siteUrl.endsWith('.json')
          ? props.siteUrl
          : `${props.siteUrl.replace(/\/$/, '')}/chatly.knowledge.json`
        : undefined);
    if (!url || typeof fetch === 'undefined') return undefined;
    let cancelled = false;
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && isKnowledge(data)) setLearned(data);
      })
      .catch(() => {
        // Knowledge file missing — page reading still works.
      });
    return () => {
      cancelled = true;
    };
  }, [props.knowledge, props.knowledgeUrl, props.siteUrl]);

  const config: ChatlyConfig = useMemo(() => {
    const overrides: Partial<ChatlyConfig> = {};
    if (props.whatsapp) overrides.whatsapp = props.whatsapp;
    if (props.theme) overrides.theme = props.theme;
    if (props.language) overrides.language = props.language;
    if (props.config) return { ...props.config, ...overrides };
    const merged =
      learned && pageKnowledge
        ? mergeKnowledge(learned, pageKnowledge)
        : learned ?? pageKnowledge;
    if (merged) return knowledgeToConfig(merged, overrides);
    return {
      shopName:
        typeof document !== 'undefined' ? document.title.split(/[|–—-]/)[0].trim() || 'My Store' : 'My Store',
      products: [],
      ...overrides,
    };
  }, [props.config, props.whatsapp, props.theme, props.language, learned, pageKnowledge]);
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = useCallback(
    (value: boolean) => {
      if (openProp === undefined) setOpenState(value);
      onOpenChange?.(value);
    },
    [openProp, onOpenChange],
  );

  const GREETINGS: Record<string, string> = {
    en: `Hello! Welcome to ${config.shopName}. Ask about prices, stock, delivery — anything.`,
    es: `¡Hola! Bienvenido a ${config.shopName}. Pregunta por precios, stock o envío.`,
    pt: `Olá! Bem-vindo à ${config.shopName}. Pergunte sobre preços, estoque ou entrega.`,
    hi: `नमस्ते! ${config.shopName} में आपका स्वागत है। कीमत, स्टॉक या डिलीवरी के बारे में पूछिए।`,
    bn: `আসসালামু আলাইকুম! ${config.shopName}-এ স্বাগতম। দাম, স্টক, ডেলিভারি — যা জানতে চান জিজ্ঞেস করুন।`,
  };
  const greeting =
    config.greeting ??
    GREETINGS[config.language && config.language !== 'auto' ? config.language : 'en'];

  const [messages, setMessages] = useState<Message[]>([
    { id: nextId++, role: 'shop', text: greeting },
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [chips, setChips] = useState<string[]>(
    config.suggestedQuestions ?? defaultChips(config.language && config.language !== 'auto' ? config.language : 'en'),
  );

  // Conversation memory: passed into the engine so follow-ups like
  // "how much is it?" resolve, and refreshed from every answer.
  const contextRef = useRef<ChatContext>({});
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Keep the greeting in sync when the shop name changes (playgrounds, CMS edits).
  const greetedFor = useRef(config.shopName);
  useEffect(() => {
    if (greetedFor.current !== config.shopName) {
      greetedFor.current = config.shopName;
      setMessages((prev) =>
        prev.length <= 1 ? [{ id: nextId++, role: 'shop', text: greeting }] : prev,
      );
    }
  }, [config.shopName, greeting]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return undefined;
    // Jump straight to the newest message (including the lead form) so the
    // latest answer is always visible, never below the fold.
    const scrollToEnd = () => {
      el.scrollTop = el.scrollHeight;
    };
    scrollToEnd();
    const raf = requestAnimationFrame(scrollToEnd);
    const timer = setTimeout(scrollToEnd, 350);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [messages, typing, open]);

  useEffect(() => {
    if (open && zeroConfig && props.refreshOnOpen !== false) readPage();
  }, [open, zeroConfig, props.refreshOnOpen, readPage]);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open]);

  const ask = useCallback(
    async (raw: string) => {
      const question = raw.trim();
      if (!question || typing) return;
      setMessages((prev) => [...prev, { id: nextId++, role: 'user', text: question }]);
      setInput('');
      setTyping(true);

      const answer = answerQuestion(question, config, contextRef.current);
      contextRef.current = answer.context ?? contextRef.current;
      let finalAnswer = answer;
      let answeredByHook = false;

      if (answer.intent === 'unknown' && config.onUnknown) {
        try {
          const extra = await config.onUnknown(question, config);
          if (extra) {
            answeredByHook = true;
            finalAnswer = { ...answer, text: extra, offerLead: false, whatsappMessage: undefined };
          }
        } catch {
          // Keep the honest fallback if the optional hook fails.
        }
      }

      if (finalAnswer.intent === 'unknown' && !answeredByHook) {
        logUnanswered(question, config);
      }

      const delay = Math.min(500 + finalAnswer.text.length * 4, 1200);
      setTimeout(() => {
        setTyping(false);
        setMessages((prev) => [
          ...prev,
          { id: nextId++, role: 'shop', text: finalAnswer.text, answer: finalAnswer },
        ]);
        setChips(finalAnswer.chips);
      }, delay);
    },
    [config, typing],
  );

  const theme = config.theme ?? 'cream';
  const scheme = config.colorScheme ?? 'auto';
  const position = config.position ?? 'bottom-right';
  const style = config.accentColor
    ? ({ '--ch-accent': config.accentColor } as React.CSSProperties)
    : undefined;

  return (
    <div
      className={`ch-root ch-theme-${theme} ch-scheme-${scheme} ch-pos-${position}${open ? ' ch-open' : ''}`}
      style={style}
    >
      {open && (
        <section
          id={panelId}
          className="ch-panel"
          role="dialog"
          aria-modal="false"
          aria-label={`Chat with ${config.shopName}`}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              launcherRef.current?.focus();
            }
          }}
        >
          <header className="ch-header">
            <div className="ch-avatar" aria-hidden="true">
              {config.shopName.trim().charAt(0).toUpperCase() || 'S'}
            </div>
            <div className="ch-header-text">
              <div className="ch-shop-name">{config.shopName}</div>
              <div className="ch-shop-status">
                <span className="ch-dot" aria-hidden="true" />
                {config.tagline ?? 'Replies instantly, day or night'}
              </div>
            </div>
            <button
              type="button"
              className="ch-close"
              aria-label="Close chat"
              onClick={() => {
                setOpen(false);
                launcherRef.current?.focus();
              }}
            >
              <CloseIcon />
            </button>
          </header>

          <div className="ch-messages" ref={listRef} aria-live="polite" aria-label="Chat messages">
            {messages.map((m) => (
              <div key={m.id} className={`ch-row ch-row-${m.role}`}>
                <div className={`ch-bubble ch-bubble-${m.role}`}>
                  {m.text.split('\n').map((line, i) => (
                    <span key={i} className="ch-line">
                      {line}
                    </span>
                  ))}
                </div>
                {m.answer && m.answer.products.length > 0 && (
                  <div className="ch-cards">
                    {m.answer.products.map((p, i) => (
                      <ProductCard key={`${p.name}-${i}`} product={p} config={config} />
                    ))}
                  </div>
                )}
                {m.answer?.intent === 'order' ? (
                  <OrderForm config={config} product={m.answer.products[0]} />
                ) : (
                  m.answer?.offerLead && (
                    <LeadForm config={config} message={m.answer.whatsappMessage ?? m.text} />
                  )
                )}
              </div>
            ))}
            {typing && (
              <div className="ch-row ch-row-shop" aria-label="Shop is typing">
                <div className="ch-bubble ch-bubble-shop ch-typing">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
          </div>

          {!typing && chips.length > 0 && (
            <div className="ch-chips" aria-label="Suggested questions">
              {chips.map((chip) => (
                <button key={chip} type="button" className="ch-chip" onClick={() => ask(chip)}>
                  {chip}
                </button>
              ))}
            </div>
          )}

          <form
            className="ch-composer"
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
          >
            <label className="ch-sr-only" htmlFor={`${panelId}-input`}>
              Type your question
            </label>
            <input
              id={`${panelId}-input`}
              ref={inputRef}
              className="ch-input"
              placeholder="Ask about price, stock, delivery…"
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="ch-send" aria-label="Send message" disabled={!input.trim()}>
              <SendIcon />
            </button>
          </form>
          <div className="ch-powered">Answers from the store's own price list · No guessing</div>
        </section>
      )}

      <button
        ref={launcherRef}
        type="button"
        className="ch-launcher"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? 'Close chat' : `Chat with ${config.shopName}`}
        onClick={() => setOpen(!open)}
      >
        {open ? <CloseIcon /> : <ChatIcon />}
        {!open && <span className="ch-launcher-label">Ask us</span>}
      </button>
    </div>
  );
}
