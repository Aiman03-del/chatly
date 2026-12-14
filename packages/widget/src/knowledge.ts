import type { ChatlyConfig, DeliveryInfo, ShopProduct } from './types';

/**
 * What Chatly learns by reading a store website.
 *
 * Every fact carries the page it came from (`sourceUrl`) and, where the
 * extraction method allows it, a confidence score. Chatly only stores facts
 * it actually found on the site — nothing here is invented.
 */

export interface KnowledgeProduct {
  name: string;
  /** Omitted when the site shows the product without a readable price. */
  price?: number;
  currencyCode?: string;
  stock?: number | boolean;
  sizes?: string[];
  variants?: string[];
  description?: string;
  tags?: string[];
  image?: string;
  url?: string;
  sourceUrl: string;
  /** 0–1. JSON-LD schema ≈ 0.95, microdata/OG ≈ 0.85–0.9, page cards ≈ 0.65. */
  confidence: number;
}

export interface KnowledgeFaq {
  question: string;
  answer: string;
  sourceUrl: string;
}

export interface ChatlyKnowledge {
  version: 1;
  /** ISO timestamp of the scan. */
  scannedAt: string;
  /** The store URL that was scanned. */
  sourceUrl: string;
  store: {
    name?: string;
    nameSourceUrl?: string;
    whatsapp?: string;
    phone?: string;
    email?: string;
    address?: string;
    hours?: string;
    currency?: string;
    currencyCode?: string;
  };
  products: KnowledgeProduct[];
  delivery?: DeliveryInfo & { sourceUrl?: string; note?: string };
  payments: string[];
  paymentsSourceUrl?: string;
  faqs: KnowledgeFaq[];
  pagesScanned: string[];
  warnings: string[];
  summary: {
    products: number;
    pricedProducts: number;
    pages: number;
    hasDelivery: boolean;
    hasPayments: boolean;
    hasWhatsapp: boolean;
    faqs: number;
  };
}

export function summarizeKnowledge(k: Omit<ChatlyKnowledge, 'summary'>): ChatlyKnowledge {
  return {
    ...k,
    summary: {
      products: k.products.length,
      pricedProducts: k.products.filter((p) => typeof p.price === 'number').length,
      pages: k.pagesScanned.length,
      hasDelivery: Boolean(k.delivery && (k.delivery.charge !== undefined || k.delivery.time || k.delivery.note)),
      hasPayments: k.payments.length > 0,
      hasWhatsapp: Boolean(k.store.whatsapp),
      faqs: k.faqs.length,
    },
  };
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$', EUR: '€', GBP: '£', INR: '₹', BDT: '৳', BRL: 'R$', PKR: 'Rs ',
  NGN: '₦', IDR: 'Rp', PHP: '₱', JPY: '¥', CNY: '¥', AUD: 'A$', CAD: 'C$',
  ZAR: 'R', KES: 'KSh ', AED: 'د.إ ', SAR: 'ر.س ', TRY: '₺', PLN: 'zł',
  SEK: 'kr', NOK: 'kr', DKK: 'kr', CHF: 'CHF ', SGD: 'S$', HKD: 'HK$',
  KRW: '₩', VND: '₫', THB: '฿', MYR: 'RM', EGP: 'E£', LKR: 'Rs ', NPR: 'Rs ',
};

export function currencySymbol(code?: string): string | undefined {
  if (!code) return undefined;
  return CURRENCY_SYMBOLS[code.toUpperCase()] ?? `${code.toUpperCase()} `;
}

/**
 * Turn learned knowledge into a widget config. `overrides` always win —
 * pass `whatsapp` here when the site didn't show a number.
 */
export function knowledgeToConfig(
  knowledge: ChatlyKnowledge,
  overrides: Partial<ChatlyConfig> = {},
): ChatlyConfig {
  const host = (() => {
    try {
      return new URL(knowledge.sourceUrl).hostname.replace(/^www\./, '');
    } catch {
      return 'My Store';
    }
  })();

  const products: ShopProduct[] = knowledge.products
    .filter((p) => typeof p.price === 'number')
    .map((p) => ({
      name: p.name,
      price: p.price as number,
      stock: p.stock,
      sizes: p.sizes,
      variants: p.variants,
      description: p.description,
      tags: p.tags,
      image: p.image,
    }));

  const base: ChatlyConfig = {
    shopName: knowledge.store.name || host,
    whatsapp: knowledge.store.whatsapp,
    phone: knowledge.store.phone,
    email: knowledge.store.email,
    address: knowledge.store.address,
    hours: knowledge.store.hours,
    currency: knowledge.store.currency || currencySymbol(knowledge.store.currencyCode) || '$',
    delivery: knowledge.delivery
      ? {
          charge: knowledge.delivery.charge,
          freeAbove: knowledge.delivery.freeAbove,
          time: knowledge.delivery.time,
          areas: knowledge.delivery.areas ?? knowledge.delivery.note,
        }
      : undefined,
    payments: knowledge.payments.length > 0 ? knowledge.payments : undefined,
    products,
    faqs: knowledge.faqs.map((f) => ({ question: f.question, answer: f.answer })),
  };

  return {
    ...base,
    ...overrides,
    products: overrides.products ?? base.products,
    delivery: overrides.delivery ?? base.delivery,
    payments: overrides.payments ?? base.payments,
    faqs: overrides.faqs ?? base.faqs,
  };
}

/** Merge two knowledge snapshots; `fresh` facts win (e.g. current page over an older scan). */
export function mergeKnowledge(base: ChatlyKnowledge, fresh: ChatlyKnowledge): ChatlyKnowledge {
  const key = (p: KnowledgeProduct) => p.name.trim().toLowerCase();
  const products = new Map<string, KnowledgeProduct>();
  for (const p of base.products) products.set(key(p), p);
  for (const p of fresh.products) {
    const existing = products.get(key(p));
    products.set(key(p), existing ? { ...existing, ...p, price: p.price ?? existing.price } : p);
  }
  const faqKeys = new Set(base.faqs.map((f) => f.question.trim().toLowerCase()));
  return summarizeKnowledge({
    version: 1,
    scannedAt: fresh.scannedAt,
    sourceUrl: base.sourceUrl,
    store: { ...base.store, ...Object.fromEntries(Object.entries(fresh.store).filter(([, v]) => v !== undefined)) },
    products: [...products.values()],
    delivery: fresh.delivery ?? base.delivery,
    payments: fresh.payments.length > 0 ? fresh.payments : base.payments,
    paymentsSourceUrl: fresh.paymentsSourceUrl ?? base.paymentsSourceUrl,
    faqs: [...base.faqs, ...fresh.faqs.filter((f) => !faqKeys.has(f.question.trim().toLowerCase()))],
    pagesScanned: [...new Set([...base.pagesScanned, ...fresh.pagesScanned])],
    warnings: [...new Set([...base.warnings, ...fresh.warnings])],
  });
}
