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
  /** Average rating, e.g. 4.8. Used only for "best / most popular" answers. */
  rating?: number;
  /** Number of reviews behind `rating`. */
  reviewCount?: number;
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
  /** Your real offer/discount text. Chatly repeats it verbatim, never invents one. */
  offers?: string;
  /** Your real return/refund/exchange policy text, repeated verbatim. */
  returns?: string;
  /** Your real warranty/guarantee text, repeated verbatim. */
  warranty?: string;
  /**
   * Called when a customer taps "Add to cart" on a product card in the chat.
   * The button only appears when this is provided. Wire it to your cart.
   */
  onAddToCart?: (product: ShopProduct) => void;
  /**
   * Called with every question Chatly could not answer, so the shop owner can
   * review them and add FAQ entries. The widget also keeps a capped local
   * list in localStorage (`chatly:unanswered`). No network calls are made.
   */
  onUnanswered?: (question: string) => void;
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
  | 'recommend'
  | 'budget'
  | 'compare'
  | 'policy'
  | 'best'
  | 'unknown';

/**
 * Conversation memory. Pass the `context` from the previous answer back into
 * `answerQuestion(question, config, context)` so follow-ups like
 * "how much is it?" resolve to the last discussed product. The widget does
 * this for you automatically.
 */
export interface ChatContext {
  lastProduct?: ShopProduct;
  lastProducts?: ShopProduct[];
  lastIntent?: AnswerIntent;
}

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
  /** Updated conversation memory — pass it into the next answerQuestion call. */
  context: ChatContext;
}
