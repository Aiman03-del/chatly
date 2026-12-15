/** Locales with built-in answers. English is the default; add yours via config copy. */
export type ChatlyLocale = 'en' | 'es' | 'pt' | 'hi' | 'bn';
export type ChatlyLanguage = 'auto' | ChatlyLocale;
/** 'banglish' = Bangla written in Latin letters; answered in the same style. */
export type DetectedLanguage = ChatlyLocale | 'banglish';
export type ChatlyTheme = 'cream' | 'green' | 'ink';
export type ChatlyColorScheme = 'auto' | 'light' | 'dark';

export interface ShopProduct {
  id?: string;
  name: string;
  price: number;
  /** Number of items in stock, or a simple true/false. Omit if you don't track stock. */
  stock?: number | boolean;
  sizes?: string[];
  variants?: string[];
  description?: string;
  /** Extra words customers might use, in any language. */
  tags?: string[];
  image?: string;
}

export interface DeliveryInfo {
  /** Delivery charge in your currency. Omit if you don't charge / don't know. */
  charge?: number;
  /** Orders at or above this amount get free delivery. */
  freeAbove?: number;
  /** e.g. "2-3 days" */
  time?: string;
  areas?: string;
}

export interface ChatlyConfig {
  shopName: string;
  tagline?: string;
  /** WhatsApp number with country code, digits only or with +. Used for lead handoff. */
  whatsapp?: string;
  phone?: string;
  email?: string;
  address?: string;
  hours?: string;
  /** Currency symbol shown before prices. Default "$". Use "€", "₹", "R$", "৳"… */
  currency?: string;
  /** 'auto' detects the customer's language per message. Default 'auto'. */
  language?: ChatlyLanguage;
  theme?: ChatlyTheme;
  /** Override the accent colour (any CSS colour). */
  accentColor?: string;
  colorScheme?: ChatlyColorScheme;
  delivery?: DeliveryInfo;
  /** e.g. ["Card", "Cash on Delivery", "UPI", "Pix", "bKash"] — whatever your store accepts. */
  payments?: string[];
  products: ShopProduct[];
  /** Store FAQ learned from the site (or written by hand). Matched before the unknown fallback. */
  faqs?: Array<{ question: string; answer: string }>;
  greeting?: string;
  suggestedQuestions?: string[];
  position?: 'bottom-right' | 'bottom-left';
  /**
   * Optional bring-your-own-key hook. If provided, it is called only when the
   * built-in engine cannot answer. Chatly never calls any API by itself and
   * works fully without this. Return null to fall back to the WhatsApp handoff.
   */
  onUnknown?: (question: string, config: ChatlyConfig) => Promise<string | null>;
}

export type AnswerIntent =
  | 'greeting'
  | 'price'
  | 'stock'
  | 'size'
  | 'delivery'
  | 'payment'
  | 'order'
  | 'location'
  | 'hours'
  | 'products'
  | 'product'
  | 'thanks'
  | 'identity'
  | 'unknown';

export interface ShopAnswer {
  text: string;
  intent: AnswerIntent;
  language: DetectedLanguage;
  /** Products to show as cards under the message. */
  products: ShopProduct[];
  /** Follow-up question chips. */
  chips: string[];
  /** True when the widget should offer the WhatsApp lead form. */
  offerLead: boolean;
  /** Prefilled WhatsApp message for the lead handoff. */
  whatsappMessage?: string;
}
