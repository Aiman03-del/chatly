import type {
  AnswerIntent,
  ChatlyConfig,
  DetectedLanguage,
  ChatContext,
  ShopAnswer,
  ShopProduct,
} from './types';

/**
 * Chatly answer engine.
 *
 * Runs 100% locally in the browser: no API key, no network, no cost.
 * English first, with built-in locales for Spanish, Portuguese, Hindi and
 * Bangla (including Banglish). It only ever answers from the store data you
 * give it — if the answer is not in your data, it says so and offers a
 * WhatsApp handoff instead of guessing.
 */

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const HI_DIGITS = '०१२३४५६७८९';

export function normalize(text: string): string {
  return text
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .replace(/[०-९]/g, (d) => String(HI_DIGITS.indexOf(d)))
    .toLowerCase()
    .replace(/[?!¿¡.,;:'"()[\]{}|/\\_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(text: string): string[] {
  return normalize(text).split(' ').filter(Boolean);
}

const BANGLISH_WORDS = new Set([
  'dam', 'daam', 'koto', 'ache', 'ase', 'korbo', 'korben', 'chai', 'lagbe',
  'kinbo', 'kinte', 'pawa', 'jabe', 'pathano', 'dokane', 'kothay', 'kokhon',
  'bhai', 'apu', 'janaben', 'bolen', 'dekhte', 'nite', 'hobe', 'naki',
  'saiz', 'dhonnobad', 'konta', 'moddhe', 'modde', 'niche', 'ferot', 'chhar', 'sosta', 'bhalo', 'sobcheye', 'etar', 'eta', 'tumi', 'apni', 'manush', 'tomar', 'apnar', 'korte', 'paro', 'paren', 'kemon', 'acho', 'achen',
]);
const SPANISH_WORDS = new Set([
  'precio', 'cuanto', 'cuánto', 'cuesta', 'tienen', 'envio', 'envío',
  'gracias', 'hola', 'comprar', 'pedido', 'disponible', 'talla', 'oferta', 'descuento', 'devolución', 'devolucion', 'recomienda', 'mejor', 'debajo', 'eres', 'quien', 'quién', 'llamas',
]);
const PORTUGUESE_WORDS = new Set([
  'preco', 'preço', 'quanto', 'custa', 'entrega', 'frete', 'obrigado',
  'obrigada', 'ola', 'olá', 'comprar', 'pedido', 'estoque', 'tamanho', 'oferta', 'desconto', 'devolução', 'devolucao', 'recomenda', 'melhor', 'abaixo', 'voce', 'você', 'quem', 'nome', 'robô',
]);
const HINGLISH_WORDS = new Set([
  'kitna', 'kitne', 'chahiye', 'milega', 'bhejo', 'dukan', 'kab', 'hai', 'sasta', 'offer', 'wapas', 'sabse', 'accha', 'andar', 'tum', 'aap', 'kaun', 'insaan', 'kaise',
]);

export function detectLanguage(text: string): DetectedLanguage {
  if (/[ঀ-৿]/.test(text)) return 'bn';
  if (/[ऀ-ॿ]/.test(text)) return 'hi';
  const words = tokens(text);
  const count = (set: Set<string>) => words.filter((w) => set.has(w)).length;
  const scores: Array<[DetectedLanguage, number]> = [
    ['banglish', count(BANGLISH_WORDS)],
    ['es', count(SPANISH_WORDS)],
    ['pt', count(PORTUGUESE_WORDS)],
    ['hi', count(HINGLISH_WORDS)],
  ];
  scores.sort((a, b) => b[1] - a[1]);
  if (scores[0][1] >= 1 && words.length <= 8) return scores[0][0];
  if (scores[0][1] >= 2) return scores[0][0];
  return 'en';
}

const INTENT_KEYWORDS: Record<Exclude<AnswerIntent, 'product' | 'unknown' | 'identity' | 'recommend' | 'budget' | 'compare' | 'policy' | 'best'>, string[]> = {
  greeting: [
    'hi', 'hello', 'hey', 'hola', 'ola', 'olá', 'namaste', 'salam', 'assalamu',
    'হাই', 'হ্যালো', 'সালাম', 'আসসালামু', 'नमस्ते',
    'how are you', 'how r u', 'kemon acho', 'kemon achen', 'কেমন আছো', 'কেমন আছেন',
    'cómo estás', 'como estas', 'como você está', 'como voce esta',
    'कैसे हो', 'कैसे हैं', 'kaise ho',
  ],
  price: [
    'price', 'cost', 'how much', 'rate', 'mrp', 'precio', 'cuanto', 'cuánto', 'cuesta', 'vale',
    'preco', 'preço', 'quanto', 'custa', 'valor', 'kitna', 'kitne', 'dam', 'daam', 'koto', 'koto taka',
    'দাম', 'কত', 'মূল্য', 'রেট', 'कीमत', 'कितना', 'दाम', 'रेट',
  ],
  stock: [
    'stock', 'available', 'in stock', 'availability', 'left', 'disponible', 'hay', 'estoque', 'disponível', 'tem',
    'ache', 'ase', 'pawa', 'paoa', 'milega', 'milbe', 'আছে', 'স্টক', 'পাওয়া', 'उपलब्ध', 'है', 'मिलेगा',
  ],
  size: ['size', 'sizes', 'sizing', 'fit', 'talla', 'tallas', 'tamanho', 'tamanhos', 'saiz', 'সাইজ', 'মাপ', 'आकार', 'साइज़', 'नाप'],
  delivery: [
    'delivery', 'shipping', 'ship', 'courier', 'envio', 'envío', 'entrega', 'frete', 'entregar',
    'pathano', 'pathate', 'charge', 'home delivery', 'ডেলিভারি', 'কুরিয়ার', 'পাঠানো', 'डिलीवरी', 'भेजना', 'डाक',
  ],
  payment: [
    'payment', 'pay', 'card', 'cash', 'cod', 'upi', 'pix', 'bkash', 'nagad', 'rocket',
    'pago', 'pagar', 'tarjeta', 'efectivo', 'pagamento', 'cartão', 'cartao', 'dinheiro', 'পেমেন্ট', 'বিকাশ', 'নগদ', 'টাকা দেওয়া',
    'नगद', 'भुगतान', 'पेमेंट', 'पैसे',
  ],
  order: [
    'order', 'buy', 'purchase', 'checkout', 'comprar', 'pedido', 'pedir', 'kinbo', 'kinte', 'lagbe', 'nibo', 'nite chai',
    'chahiye', 'lena hai', 'অর্ডার', 'কিনবো', 'কিনতে', 'নিবো', 'लागবে', 'ऑर्डर', 'खरीदना', 'चाहिए', 'लेना',
  ],
  location: [
    'address', 'location', 'where', 'shop', 'store', 'direccion', 'dirección', 'donde', 'endereco',
    'endereço', 'onde', 'dokan', 'kothay', 'dukan', 'ঠিকানা', 'কোথায়', 'দোকান', 'पता', 'कहाँ', 'दुकान',
  ],
  hours: [
    'open', 'close', 'hours', 'timing', 'horario', 'horário', 'abierto', 'aberto', 'kokhon', 'kab', 'খোলা',
    'বন্ধ', 'কখন', 'कब', 'खुला', 'बंद',
  ],
  products: [
    'products', 'collection', 'catalog', 'catalogue', 'list', 'items', 'productos', 'produtos', 'catálogo', 'catalogo',
    'কালেকশন', 'পণ্য', 'उत्पाद', 'सामान',
  ],
  thanks: ['thanks', 'thank', 'thankyou', 'gracias', 'obrigado', 'obrigada', 'dhonnobad', 'ধন্যবাদ', 'धन्यवाद', 'शुक्रिया', 'shukriya'],
};


/**
 * "Are you AI?" and friends, in every supported language. Phrases, not
 * single words, so a product that happens to contain "AI" or "robot" in
 * its name still gets a shop answer (shop intents are checked first).
 */
const IDENTITY_PHRASES = [
  // English
  'are you ai', 'are you an ai', 'are you a bot', 'are you bot',
  'are you a robot', 'are you robot', 'are you human', 'are you a human',
  'are you real', 'real person', 'who are you', 'what is your name',
  'whats your name', 'your name', 'what can you do', 'what do you do',
  'are you chatgpt', 'are you automated', 'is this ai', 'is this a bot',
  'human or bot', 'human or ai', 'bot or human', 'ai or human',
  'talk to a human', 'talking to a human', 'speak to a human',
  // Spanish
  'eres un robot', 'eres humano', 'eres humana', 'eres una ia', 'eres ia',
  'eres un bot', 'quién eres', 'quien eres', 'cómo te llamas',
  'como te llamas', 'qué puedes hacer', 'que puedes hacer', 'eres real',
  // Portuguese
  'você é um robô', 'voce e um robo', 'você é humano', 'voce e humano',
  'você é uma ia', 'voce e uma ia', 'quem é você', 'quem e voce',
  'qual é o seu nome', 'qual seu nome', 'o que você pode fazer',
  'o que voce pode fazer', 'o que você faz', 'o que voce faz',
  // Hindi / Hinglish
  'क्या तुम ai हो', 'क्या आप ai हैं', 'तुम कौन हो', 'आप कौन हैं',
  'तुम्हारा नाम क्या है', 'आपका नाम क्या है', 'क्या तुम इंसान हो',
  'क्या आप इंसान हैं', 'तुम क्या कर सकते हो', 'आप क्या कर सकते हैं',
  'रोबोट हो', 'बॉट हो',
  'tum kaun ho', 'aap kaun ho', 'tumhara naam kya hai', 'aapka naam kya hai',
  'kya tum ai ho', 'kya aap ai ho', 'tum robot ho', 'aap robot ho',
  'tum insaan ho', 'aap insaan ho', 'tum kya kar sakte ho',
  // Bangla script
  'তুমি কি ai', 'আপনি কি ai', 'তুমি কি মানুষ', 'আপনি কি মানুষ',
  'তুমি কে', 'আপনি কে', 'তোমার নাম কি', 'আপনার নাম কি',
  'তুমি কি রোবট', 'আপনি কি রোবট', 'তুমি কি বট', 'আপনি কি বট',
  'তুমি কি করতে পারো', 'আপনি কি করতে পারেন', 'মানুষ নাকি', 'ai নাকি',
  // Banglish
  'tumi ki ai', 'apni ki ai', 'tumi ki manush', 'apni ki manush',
  'tumi ke', 'apni ke', 'tomar naam ki', 'apnar naam ki',
  'tumi ki robot', 'apni ki robot', 'tumi ki bot', 'apni ki bot',
  'tumi ki korte paro', 'apni ki korte paren', 'manush naki', 'ai naki',
];

function isIdentityQuestion(normalized: string): boolean {
  const padded = ` ${normalized} `;
  return IDENTITY_PHRASES.some((p) => padded.includes(` ${p} `) || normalized === p);
}

function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

function hasKeyword(words: string[], normalized: string, keywords: string[]): boolean {
  return keywords.some((k) => {
    if (k.includes(' ')) return normalized.includes(k);
    if (words.includes(k)) return true;
    // Tolerate one typo in longer keywords: "delivry", "paymnt", "stok".
    return k.length >= 5 && words.some((w) => w.length >= 4 && w[0] === k[0] && editDistance(w, k) <= 1);
  });
}

const POLICY_KEYWORDS = {
  offer: [
    'offer', 'offers', 'discount', 'promo', 'coupon', 'sale', 'deal', 'oferta',
    'descuento', 'promoción', 'promocion', 'cupón', 'cupon', 'desconto',
    'promoção', 'promocao', 'cupom', 'chhar', 'ছাড়', 'অফার', 'ডিসকাউন্ট',
    'ऑफर', 'छूट', 'डिस्काउंट',
  ],
  returns: [
    'return', 'refund', 'exchange', 'replace', 'replacement', 'devolución',
    'devolucion', 'reembolso', 'cambio', 'devolução', 'devolucao', 'troca',
    'ferot', 'ফেরত', 'রিটার্ন', 'বদলি', 'wapas', 'वापसी', 'रिफंड', 'बदली',
  ],
  warranty: [
    'warranty', 'guarantee', 'garantía', 'garantia', 'ওয়ারেন্টি', 'গ্যারান্টি',
    'वारंटी', 'गारंटी',
  ],
};

const BEST_PHRASES = [
  'best seller', 'bestseller', 'most popular', 'top rated', 'best one',
  'best product', 'which is best', 'sobcheye bhalo', 'shobcheye bhalo',
  'সবচেয়ে ভালো', 'সবচেয়ে ভালো', 'জনপ্রিয়', 'mas vendido', 'más vendido',
  'mejor producto', 'mais vendido', 'melhor produto', 'sabse accha',
  'sabse achha', 'सबसे अच्छा', 'सबसे लोकप्रिय',
];

const COMPARE_WORDS = [
  'compare', 'comparison', 'versus', 'vs', 'which is better', 'better one',
  'difference between', 'comparar', 'comparación', 'comparacao', 'comparação',
  'qual é melhor', 'qual e melhor', 'cuál es mejor', 'cual es mejor',
  'konta bhalo hobe', 'কোনটা ভালো হবে', 'তুলনা', 'kaun sa accha',
  'कौन सा अच्छा', 'फर्क',
];

const RECOMMEND_PHRASES = [
  'recommend', 'suggest', 'suggestion', 'which one should', 'what should i',
  'konta nibo', 'konta kinbo', 'jonno konta', 'জন্য কোনটা', 'কোনটা নিবো',
  'কোনটা কিনবো', 'পরামর্শ', 'সাজেশন', 'recomienda', 'sugiere',
  'recomenda', 'sugere', 'ke liye kaun', 'ke liye kya',
  'के लिए कौन', 'के लिए क्या', 'सलाह',
];

const BUDGET_CUES = [
  'under', 'below', 'within', 'less than', 'up to', 'max', 'budget',
  'moddhe', 'modde', 'niche', 'মধ্যে', 'ভিতরে', 'নিচে', 'menos de',
  'debajo de', 'abaixo de', 'até', 'ate', 'kam me', 'andar', 'के अंदर',
  'से कम', 'तक',
];

/** Parse "under $20" / "20 dollar er moddhe" / "500 takar moddhe". */
export function parseBudget(question: string): number | null {
  const normalized = normalize(question);
  const words = normalized.split(' ');
  const hasCue = BUDGET_CUES.some((c) =>
    c.includes(' ') ? normalized.includes(c) : words.includes(c),
  );
  if (!hasCue) return null;
  const numbers = normalized.match(/\d+(?:\.\d+)?/g);
  if (!numbers) return null;
  const value = Math.max(...numbers.map(Number));
  return value > 0 ? value : null;
}

function policyKind(words: string[], normalized: string): keyof typeof POLICY_KEYWORDS | null {
  for (const kind of ['returns', 'warranty', 'offer'] as const) {
    if (hasKeyword(words, normalized, POLICY_KEYWORDS[kind])) return kind;
  }
  return null;
}

export function detectIntent(text: string): AnswerIntent {
  const words = tokens(text);
  const normalized = normalize(text);
  if (parseBudget(text) !== null) return 'budget';
  if (BEST_PHRASES.some((p) => normalized.includes(p))) return 'best';
  if (hasKeyword(words, normalized, COMPARE_WORDS)) return 'compare';
  if (policyKind(words, normalized)) return 'policy';
  if (RECOMMEND_PHRASES.some((p) => normalized.includes(p))) return 'recommend';
  // A specific question wins over the generic list question:
  // "size ki ki ache?" is about sizes, not the catalogue.
  const specific: AnswerIntent[] = ['order', 'delivery', 'payment', 'size', 'price'];
  for (const intent of specific) {
    if (hasKeyword(words, normalized, INTENT_KEYWORDS[intent as keyof typeof INTENT_KEYWORDS])) {
      return intent;
    }
  }
  // "Are you AI?" — after shop questions, so "are you AI, what's the
  // price of X?" still answers the price.
  if (isIdentityQuestion(normalized)) return 'identity';
  // "ki ki ache" / "what do you have" means the catalogue, not a stock check.
  if (
    normalized.includes('ki ki') ||
    normalized.includes('কি কি') ||
    normalized.includes('what do you have') ||
    normalized.includes('what do you sell') ||
    hasKeyword(words, normalized, INTENT_KEYWORDS.products)
  ) {
    return 'products';
  }
  const rest: AnswerIntent[] = ['greeting', 'thanks', 'stock', 'location', 'hours'];
  for (const intent of rest) {
    if (hasKeyword(words, normalized, INTENT_KEYWORDS[intent as keyof typeof INTENT_KEYWORDS])) {
      return intent;
    }
  }
  return 'unknown';
}


const GENERIC_WORDS = new Set([
  'the', 'a', 'an', 'of', 'for', 'er', 'ta', 'ti', 'ki', 'ache', 'ase',
  'dam', 'koto', 'price', 'size', 'order', 'chai', 'lagbe', 'stock',
  'precio', 'preco', 'quanto', 'cuanto', 'kitna', 'hai',
]);

export function matchProducts(text: string, products: ShopProduct[]): ShopProduct[] {
  const words = tokens(text).filter((w) => !GENERIC_WORDS.has(w));
  const normalized = normalize(text);
  const scored = products.map((product) => {
    let score = 0;
    const nameWords = tokens(product.name);
    const tagWords = (product.tags ?? []).flatMap((t) => tokens(t));
    if (normalized.includes(normalize(product.name))) score += 10;
    for (const word of words) {
      if (nameWords.includes(word)) score += 3;
      else if (tagWords.includes(word)) score += 3;
      else if (word.length >= 4 && nameWords.some((n) => n.startsWith(word) || word.startsWith(n))) score += 2;
      else if (word.length >= 5 && [...nameWords, ...tagWords].some((n) => editDistance(word, n) <= 1)) score += 2;
    }
    return { product, score };
  });
  return scored
    .filter((s) => s.score >= 3)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.product);
}

export function formatPrice(price: number, currency = '$'): string {
  return `${currency}${price.toLocaleString('en-US')}`;
}

export function isInStock(product: ShopProduct): boolean | null {
  if (product.stock === undefined) return null;
  if (typeof product.stock === 'boolean') return product.stock;
  return product.stock > 0;
}

type Lang = DetectedLanguage;

interface Strings {
  greeting: (shop: string) => string;
  identity: (shop: string, hasWhatsapp: boolean) => string;
  thanks: string;
  unknown: string;
  noInfo: string;
  chips: string[];
  priceOf: (name: string, price: string) => string;
  pricesHead: string;
  inStock: (name: string, count: number | null) => string;
  outOfStock: (name: string) => string;
  stockUnknown: (name: string) => string;
  inStockList: (names: string) => string;
  sizesOf: (name: string, list: string) => string;
  catalogue: (names: string) => string;
  deliveryCharge: (amount: string) => string;
  freeAbove: (amount: string) => string;
  deliveryTime: (time: string) => string;
  payBy: (list: string) => string;
  orderSteps: (productPart: string) => string;
  address: (address: string) => string;
  hours: (hours: string) => string;
  recommendHead: string;
  budgetHead: (amount: string) => string;
  budgetNone: (amount: string, cheapest: string) => string;
  compareHead: string;
  cheaper: (name: string) => string;
  bestHead: string;
  bestNoData: string;
}

const STRINGS: Record<Lang, Strings> = {
  en: {
    greeting: (shop) => `Hello! Welcome to ${shop}. Ask me about prices, stock, sizes, delivery or payment — I reply right away.`,
    identity: (shop, wa) =>
      `Yes — I'm Chatly, an automated assistant for ${shop}, not a human. I answer instantly from the store's own price, stock and delivery information. ${wa ? 'If you would like to talk to a person, tap below to message the store on WhatsApp.' : 'Ask me about prices, stock or delivery and I will help right away.'}`,
    thanks: 'You are most welcome! Anything else you would like to know?',
    unknown:
      "Sorry, I don't have that information yet. Leave your name and number, or tap below to ask the store directly on WhatsApp — they will reply personally.",
    noInfo:
      "I don't have that information yet, so I won't guess. Please ask the store on WhatsApp and they will confirm.",
    chips: ['What do you sell?', 'Delivery charge?', 'Cash on delivery?', 'How do I order?'],
    priceOf: (name, price) => `${name}: ${price}.`,
    pricesHead: 'Here are our prices:\n',
    inStock: (name, count) => (count !== null ? `Yes, in stock: ${name} (${count} left).` : `Yes, in stock: ${name}.`),
    outOfStock: (name) => `Sorry, out of stock right now: ${name}.`,
    stockUnknown: (name) => `I don't have stock information for ${name}.`,
    inStockList: (names) => `In stock right now: ${names}. Which one are you looking for?`,
    sizesOf: (name, list) => `${name} — available options: ${list}.`,
    catalogue: (names) => `We currently have: ${names}. Which one would you like the price of?`,
    deliveryCharge: (amount) => `Delivery charge is ${amount}.`,
    freeAbove: (amount) => `Delivery is free on orders of ${amount} or more.`,
    deliveryTime: (time) => `It usually takes ${time}.`,
    payBy: (list) => `You can pay by: ${list}.`,
    orderSteps: (part) =>
      `Ordering is easy: ${part ? `to order ${part}, ` : ''}send your name, address and phone number on WhatsApp and the store will confirm your order.`,
    address: (a) => `You can find us at: ${a}`,
    hours: (h) => `We are open: ${h}`,
    recommendHead: 'Based on what you described, I would look at these:',
    budgetHead: (amount) => `Within ${amount}, we have:`,
    budgetNone: (amount, cheapest) => `Nothing is within ${amount} right now. Our lowest-priced item is ${cheapest}.`,
    compareHead: 'Here they are side by side:',
    cheaper: (name) => `${name} costs less.`,
    bestHead: 'Our best-rated picks:',
    bestNoData: 'I do not have sales or rating data for this store, so I will not guess a bestseller. In stock right now:',
  },
  es: {
    greeting: (shop) => `¡Hola! Bienvenido a ${shop}. Pregúntame por precios, stock, tallas, envío o pago — respondo al instante.`,
    identity: (shop, wa) =>
      `Sí, soy Chatly, un asistente automático de ${shop}, no una persona. Respondo al instante con los precios, el stock y la información de envío de la tienda. ${wa ? 'Si quieres hablar con una persona, toca abajo para escribir a la tienda por WhatsApp.' : 'Pregúntame por precios, stock o envío y te ayudo enseguida.'}`,
    thanks: '¡De nada! ¿Quieres saber algo más?',
    unknown:
      'Perdón, todavía no tengo esa información. Deja tu nombre y número, o toca abajo para preguntar directamente a la tienda por WhatsApp.',
    noInfo:
      'Todavía no tengo esa información, así que no voy a adivinar. Pregunta a la tienda por WhatsApp y te lo confirman.',
    chips: ['¿Qué venden?', '¿Cuánto cuesta el envío?', '¿Pago contra entrega?', '¿Cómo hago un pedido?'],
    priceOf: (name, price) => `${name}: ${price}.`,
    pricesHead: 'Estos son nuestros precios:\n',
    inStock: (name, count) => (count !== null ? `Sí, en stock: ${name} (quedan ${count}).` : `Sí, en stock: ${name}.`),
    outOfStock: (name) => `Perdón, agotado ahora mismo: ${name}.`,
    stockUnknown: (name) => `No tengo información de stock de ${name}.`,
    inStockList: (names) => `En stock ahora: ${names}. ¿Cuál buscas?`,
    sizesOf: (name, list) => `${name} — tallas: ${list}.`,
    catalogue: (names) => `Ahora tenemos: ${names}. ¿De cuál quieres el precio?`,
    deliveryCharge: (amount) => `El envío cuesta ${amount}.`,
    freeAbove: (amount) => `El envío es gratis en pedidos de ${amount} o más.`,
    deliveryTime: (time) => `Normalmente tarda ${time}.`,
    payBy: (list) => `Puedes pagar con: ${list}.`,
    orderSteps: (part) =>
      `Pedir es fácil: ${part ? `para pedir ${part}, ` : ''}envía tu nombre, dirección y teléfono por WhatsApp y la tienda confirmará tu pedido.`,
    address: (a) => `Estamos en: ${a}`,
    hours: (h) => `Abrimos: ${h}`,
    recommendHead: 'Según lo que describes, miraría estos:',
    budgetHead: (amount) => `Por ${amount} o menos, tenemos:`,
    budgetNone: (amount, cheapest) => `Ahora mismo no hay nada por ${amount} o menos. Lo más económico es ${cheapest}.`,
    compareHead: 'Aquí están, lado a lado:',
    cheaper: (name) => `${name} cuesta menos.`,
    bestHead: 'Nuestros mejor valorados:',
    bestNoData: 'No tengo datos de ventas ni valoraciones de esta tienda, así que no voy a inventar un más vendido. En stock ahora:',
  },
  pt: {
    greeting: (shop) => `Olá! Bem-vindo à ${shop}. Pergunte sobre preços, estoque, tamanhos, entrega ou pagamento — respondo na hora.`,
    identity: (shop, wa) =>
      `Sim, sou o Chatly, um assistente automático da ${shop}, não uma pessoa. Respondo na hora com os preços, o estoque e as informações de entrega da loja. ${wa ? 'Se quiser falar com uma pessoa, toque abaixo para chamar a loja no WhatsApp.' : 'Pergunte sobre preços, estoque ou entrega e eu ajudo na hora.'}`,
    thanks: 'De nada! Quer saber mais alguma coisa?',
    unknown:
      'Desculpe, ainda não tenho essa informação. Deixe seu nome e número, ou toque abaixo para perguntar direto à loja no WhatsApp.',
    noInfo:
      'Ainda não tenho essa informação, então não vou chutar. Pergunte à loja no WhatsApp e eles confirmam.',
    chips: ['O que vocês vendem?', 'Quanto é a entrega?', 'Pagamento na entrega?', 'Como faço um pedido?'],
    priceOf: (name, price) => `${name}: ${price}.`,
    pricesHead: 'Nossos preços:\n',
    inStock: (name, count) => (count !== null ? `Sim, em estoque: ${name} (restam ${count}).` : `Sim, em estoque: ${name}.`),
    outOfStock: (name) => `Desculpe, fora de estoque agora: ${name}.`,
    stockUnknown: (name) => `Não tenho informação de estoque de ${name}.`,
    inStockList: (names) => `Em estoque agora: ${names}. Qual você procura?`,
    sizesOf: (name, list) => `${name} — tamanhos: ${list}.`,
    catalogue: (names) => `Temos agora: ${names}. De qual você quer o preço?`,
    deliveryCharge: (amount) => `A entrega custa ${amount}.`,
    freeAbove: (amount) => `Entrega grátis em pedidos de ${amount} ou mais.`,
    deliveryTime: (time) => `Normalmente leva ${time}.`,
    payBy: (list) => `Você pode pagar com: ${list}.`,
    orderSteps: (part) =>
      `Pedir é fácil: ${part ? `para pedir ${part}, ` : ''}envie seu nome, endereço e telefone no WhatsApp e a loja confirma seu pedido.`,
    address: (a) => `Estamos em: ${a}`,
    hours: (h) => `Abrimos: ${h}`,
    recommendHead: 'Pelo que você descreveu, eu olharia estes:',
    budgetHead: (amount) => `Por ${amount} ou menos, temos:`,
    budgetNone: (amount, cheapest) => `Agora não há nada por ${amount} ou menos. O mais barato é ${cheapest}.`,
    compareHead: 'Aqui estão, lado a lado:',
    cheaper: (name) => `${name} custa menos.`,
    bestHead: 'Nossos mais bem avaliados:',
    bestNoData: 'Não tenho dados de vendas ou avaliações desta loja, então não vou inventar um mais vendido. Em estoque agora:',
  },
  hi: {
    greeting: (shop) => `नमस्ते! ${shop} में आपका स्वागत है। कीमत, स्टॉक, साइज़, डिलीवरी या पेमेंट के बारे में पूछिए — मैं तुरंत जवाब देता हूँ।`,
    identity: (shop, wa) =>
      `हाँ, मैं Chatly हूँ — ${shop} का एक ऑटोमेटेड असिस्टेंट, इंसान नहीं। मैं दुकान की अपनी कीमत, स्टॉक और डिलीवरी जानकारी से तुरंत जवाब देता हूँ। ${wa ? 'अगर आप किसी इंसान से बात करना चाहते हैं, तो नीचे दबाकर WhatsApp पर दुकान को मैसेज कीजिए।' : 'कीमत, स्टॉक या डिलीवरी के बारे में पूछिए, मैं तुरंत मदद करूँगा।'}`,
    thanks: 'आपका स्वागत है! और कुछ जानना है?',
    unknown:
      'माफ़ कीजिए, यह जानकारी मेरे पास अभी नहीं है। अपना नाम और नंबर छोड़िए, या नीचे दबाकर WhatsApp पर सीधे दुकान से पूछिए।',
    noInfo:
      'यह जानकारी मेरे पास नहीं है, इसलिए अंदाज़ा नहीं लगाऊँगा। WhatsApp पर दुकान से पूछिए, वे पक्का बता देंगे।',
    chips: ['क्या-क्या मिलता है?', 'डिलीवरी चार्ज कितना?', 'कैश ऑन डिलीवरी है?', 'ऑर्डर कैसे करूँ?'],
    priceOf: (name, price) => `${name} की कीमत ${price} है।`,
    pricesHead: 'हमारी कीमतें:\n',
    inStock: (name, count) => (count !== null ? `हाँ, ${name} स्टॉक में है (${count} बचे हैं)।` : `हाँ, ${name} स्टॉक में है।`),
    outOfStock: (name) => `माफ़ कीजिए, ${name} अभी स्टॉक में नहीं है।`,
    stockUnknown: (name) => `${name} के स्टॉक की जानकारी मेरे पास नहीं है।`,
    inStockList: (names) => `अभी स्टॉक में है: ${names}। आप कौन-सा ढूँढ रहे हैं?`,
    sizesOf: (name, list) => `${name} इन साइज़ में है: ${list}।`,
    catalogue: (names) => `हमारे पास है: ${names}। किसकी कीमत जाननी है?`,
    deliveryCharge: (amount) => `डिलीवरी चार्ज ${amount} है।`,
    freeAbove: (amount) => `${amount} या उससे ज़्यादा के ऑर्डर पर डिलीवरी मुफ़्त है।`,
    deliveryTime: (time) => `आमतौर पर ${time} लगता है।`,
    payBy: (list) => `आप इनसे पेमेंट कर सकते हैं: ${list}।`,
    orderSteps: (part) =>
      `ऑर्डर करना आसान है: ${part ? `${part} के लिए ` : ''}अपना नाम, पता और फ़ोन नंबर WhatsApp पर भेजिए, दुकान ऑर्डर पक्का कर देगी।`,
    address: (a) => `हमारा पता: ${a}`,
    hours: (h) => `हम खुले रहते हैं: ${h}`,
    recommendHead: 'आपने जो बताया, उसके हिसाब से ये देखिए:',
    budgetHead: (amount) => `${amount} के अंदर हमारे पास है:`,
    budgetNone: (amount, cheapest) => `अभी ${amount} के अंदर कुछ नहीं है। सबसे सस्ता है ${cheapest}।`,
    compareHead: 'दोनों साथ-साथ ये रहे:',
    cheaper: (name) => `${name} सस्ता है।`,
    bestHead: 'हमारे सबसे अच्छे रेटिंग वाले:',
    bestNoData: 'मेरे पास इस दुकान की बिक्री या रेटिंग की जानकारी नहीं है, इसलिए अंदाज़ा नहीं लगाऊँगा। अभी स्टॉक में है:',
  },
  bn: {
    greeting: (shop) => `আসসালামু আলাইকুম! ${shop}-এ স্বাগতম। দাম, স্টক, সাইজ, ডেলিভারি বা পেমেন্ট নিয়ে জিজ্ঞেস করুন — আমি সাথে সাথে উত্তর দিচ্ছি।`,
    identity: (shop, wa) =>
      `হ্যাঁ, আমি Chatly — ${shop}-এর একটি অটোমেটেড সহকারী, মানুষ নই। দোকানের নিজের দাম, স্টক আর ডেলিভারির তথ্য থেকে আমি সাথে সাথে উত্তর দিই। ${wa ? 'মানুষের সঙ্গে কথা বলতে চাইলে নিচে চাপ দিয়ে WhatsApp-এ দোকানে মেসেজ করুন।' : 'দাম, স্টক বা ডেলিভারি নিয়ে জিজ্ঞেস করুন, আমি এখনই সাহায্য করছি।'}`,
    thanks: 'আপনাকেও ধন্যবাদ! আর কিছু জানতে চাইলে জিজ্ঞেস করুন।',
    unknown:
      'দুঃখিত, এই তথ্যটা আমার কাছে এখনো নেই। আপনার নাম আর নম্বর দিন, অথবা নিচে চাপ দিয়ে WhatsApp-এ সরাসরি দোকানে জিজ্ঞেস করুন — ওনারা নিজে উত্তর দেবেন।',
    noInfo:
      'এই তথ্যটা আমার কাছে নেই, তাই অনুমান করে বলছি না। WhatsApp-এ দোকানে জিজ্ঞেস করলে ওনারা নিশ্চিত করে বলবেন।',
    chips: ['কি কি আছে?', 'ডেলিভারি চার্জ কত?', 'ক্যাশ অন ডেলিভারি আছে?', 'অর্ডার করবো কিভাবে?'],
    priceOf: (name, price) => `${name}-এর দাম ${price}।`,
    pricesHead: 'আমাদের দামগুলো:\n',
    inStock: (name, count) => (count !== null ? `হ্যাঁ, ${name} স্টকে আছে (${count}টি)।` : `হ্যাঁ, ${name} স্টকে আছে।`),
    outOfStock: (name) => `দুঃখিত, ${name} এখন স্টকে নেই।`,
    stockUnknown: (name) => `${name}-এর স্টক সম্পর্কে আমার কাছে তথ্য নেই।`,
    inStockList: (names) => `স্টকে আছে: ${names}। কোনটা খুঁজছেন?`,
    sizesOf: (name, list) => `${name}-এর সাইজ পাবেন: ${list}।`,
    catalogue: (names) => `আমাদের কাছে আছে: ${names}। কোনটার দাম জানতে চান?`,
    deliveryCharge: (amount) => `ডেলিভারি চার্জ ${amount}।`,
    freeAbove: (amount) => `${amount} বা তার বেশি অর্ডারে ডেলিভারি ফ্রি।`,
    deliveryTime: (time) => `সময় লাগে ${time}।`,
    payBy: (list) => `পেমেন্ট করতে পারবেন: ${list}।`,
    orderSteps: (part) =>
      `অর্ডার করা সহজ: ${part ? part + ' নিতে ' : ''}আপনার নাম, ঠিকানা আর ফোন নম্বর WhatsApp-এ পাঠালেই হবে। দোকান থেকে নিশ্চিত করে জানানো হবে।`,
    address: (a) => `আমাদের ঠিকানা: ${a}`,
    hours: (h) => `আমরা খোলা থাকি: ${h}`,
    recommendHead: 'আপনি যা বললেন, সেই অনুযায়ী এগুলো দেখুন:',
    budgetHead: (amount) => `${amount}-এর মধ্যে আমাদের কাছে আছে:`,
    budgetNone: (amount, cheapest) => `এখন ${amount}-এর মধ্যে কিছু নেই। সবচেয়ে কম দামেরটা হলো ${cheapest}।`,
    compareHead: 'দুটো পাশাপাশি দিলাম:',
    cheaper: (name) => `${name}-এর দাম কম।`,
    bestHead: 'আমাদের সবচেয়ে ভালো রেটিং পাওয়া পণ্য:',
    bestNoData: 'এই দোকানের বিক্রি বা রেটিংয়ের তথ্য আমার কাছে নেই, তাই অনুমান করে বলছি না। এখন স্টকে আছে:',
  },
  banglish: {
    greeting: (shop) => `Hello! ${shop} e welcome. Dam, stock, size, delivery ba payment niye jiggesh korun — ami ekhoni answer dicchi.`,
    identity: (shop, wa) =>
      `Ha, ami Chatly — ${shop} er ekta automated assistant, manush noi. Dokaner nijer dam, stock ar delivery information theke ami ekhoni answer dii. ${wa ? 'Manusher sathe kotha bolte chaile niche chap diye WhatsApp e dokane message korun.' : 'Dam, stock ba delivery niye jiggesh korun, ami ekhoni help korchi.'}`,
    thanks: 'Apnakeo dhonnobad! Aro kichu jante chaile jiggesh korun.',
    unknown:
      'Sorry, ei information ta amar kache ekhono nai. Apnar naam ar number din, othoba niche chap diye WhatsApp e sorasori dokane jiggesh korun — onara nije answer diben.',
    noInfo:
      'Ei information ta amar kache nai, tai onuman kore bolchi na. WhatsApp e dokane jiggesh korle onara confirm kore bolben.',
    chips: ['Ki ki ache?', 'Delivery charge koto?', 'Cash on delivery ache?', 'Order korbo kivabe?'],
    priceOf: (name, price) => `${name} er dam ${price}.`,
    pricesHead: 'Amader dam gulo:\n',
    inStock: (name, count) => (count !== null ? `Ha, ${name} stock e ache (${count}ti).` : `Ha, ${name} stock e ache.`),
    outOfStock: (name) => `Sorry, ${name} ekhon stock e nai.`,
    stockUnknown: (name) => `${name} er stock niye amar kache information nai.`,
    inStockList: (names) => `Stock e ache: ${names}. Konta khujchen?`,
    sizesOf: (name, list) => `${name} er size paben: ${list}.`,
    catalogue: (names) => `Amader kache ache: ${names}. Kontar dam jante chan?`,
    deliveryCharge: (amount) => `Delivery charge ${amount}.`,
    freeAbove: (amount) => `${amount} ba tar beshi order e delivery free.`,
    deliveryTime: (time) => `Somoy lage ${time}.`,
    payBy: (list) => `Payment korte parben: ${list}.`,
    orderSteps: (part) =>
      `Order kora shohoj: ${part ? part + ' nite ' : ''}apnar naam, thikana ar phone number WhatsApp e pathalei hobe. Dokan theke confirm kore janano hobe.`,
    address: (a) => `Amader thikana: ${a}`,
    hours: (h) => `Amra khola thaki: ${h}`,
    recommendHead: 'Apni ja bollen, sei onujayi egulo dekhun:',
    budgetHead: (amount) => `${amount} er moddhe amader kache ache:`,
    budgetNone: (amount, cheapest) => `Ekhon ${amount} er moddhe kichu nai. Sobcheye kom damer ta holo ${cheapest}.`,
    compareHead: 'Duto pashapashi dilam:',
    cheaper: (name) => `${name} er dam kom.`,
    bestHead: 'Amader sobcheye bhalo rating pawa product:',
    bestNoData: 'Ei dokaner bikri ba rating er information amar kache nai, tai onuman kore bolchi na. Ekhon stock e ache:',
  },
};

export function defaultChips(lang: Lang): string[] {
  return STRINGS[lang].chips;
}

function sizeLine(p: ShopProduct, lang: Lang): string | null {
  const options = [...(p.sizes ?? []), ...(p.variants ?? [])];
  if (options.length === 0) return null;
  return STRINGS[lang].sizesOf(p.name, options.join(', '));
}

function stockLine(p: ShopProduct, lang: Lang): string {
  const s = STRINGS[lang];
  const inStock = isInStock(p);
  if (inStock === null) return s.stockUnknown(p.name);
  if (inStock) return s.inStock(p.name, typeof p.stock === 'number' ? p.stock : null);
  return s.outOfStock(p.name);
}


/**
 * WhatsApp is optional, never mandatory. When the site shares no WhatsApp
 * number, Chatly never asks for one — the fallback is honest text plus any
 * contact route actually found on the site (email / address).
 */
const CONTACT_LINE: Record<Lang, (contact: string) => string> = {
  en: (c) => ` You can reach the store at ${c}.`,
  es: (c) => ` Puedes contactar a la tienda en ${c}.`,
  pt: (c) => ` Você pode falar com a loja em ${c}.`,
  hi: (c) => ` आप दुकान से ${c} पर संपर्क कर सकते हैं।`,
  bn: (c) => ` দোকানে যোগাযোগ করতে পারেন: ${c}।`,
  banglish: (c) => ` Dokane jogajog korte paren: ${c}.`,
};

const ORDER_PLAIN: Record<Lang, string> = {
  en: 'You can order right here on the website — add the item to your cart and check out.',
  es: 'Puedes pedir aquí mismo en la web: añade el producto al carrito y completa la compra.',
  pt: 'Você pode pedir aqui mesmo no site: adicione o produto ao carrinho e finalize a compra.',
  hi: 'आप यहीं वेबसाइट पर ऑर्डर कर सकते हैं — सामान कार्ट में डालकर चेकआउट कीजिए।',
  bn: 'আপনি এই ওয়েবসাইট থেকেই অর্ডার করতে পারবেন — কার্টে যোগ করে চেকআউট করুন।',
  banglish: 'Apni ei website thekei order korte parben — cart e jog kore checkout korun.',
};

function firstSentence(text: string): string {
  const m = text.match(/^[^.!?।]+[.!?।]/);
  return m ? m[0] : text;
}

function contactSuffix(config: ChatlyConfig, lang: Lang): string {
  const contact = config.email ?? config.address;
  return contact ? CONTACT_LINE[lang](contact) : '';
}

function unknownText(config: ChatlyConfig, s: Strings, lang: Lang): string {
  if (config.whatsapp) return s.unknown;
  return firstSentence(s.unknown) + contactSuffix(config, lang);
}

function noInfoText(config: ChatlyConfig, s: Strings, lang: Lang): string {
  if (config.whatsapp) return s.noInfo;
  return firstSentence(s.noInfo) + contactSuffix(config, lang);
}

function orderText(config: ChatlyConfig, s: Strings, lang: Lang, part: string): string {
  if (config.whatsapp) return s.orderSteps(part);
  return (part ? `${part}. ` : '') + ORDER_PLAIN[lang] + contactSuffix(config, lang);
}

const PRONOUNS = [
  'it', 'this', 'that', 'eta', 'etar', 'eita', 'eitar', 'seta', 'setar',
  'এটা', 'এটার', 'সেটা', 'সেটার', 'ওটা', 'ওটার', 'esto', 'eso', 'este',
  'isso', 'esse', 'ye', 'yeh', 'iska', 'iski', 'यह', 'इसका', 'इसकी',
];

/** Score products against a stated need ("for dry skin") via tags/description. */
function recommendMatches(question: string, products: ShopProduct[]): ShopProduct[] {
  const stop = new Set([
    ...GENERIC_WORDS, 'for', 'the', 'with', 'and', 'jonno', 'konta', 'nibo',
    'kinbo', 'bhalo', 'hobe', 'recommend', 'suggest', 'which', 'what',
    'should', 'para', 'piel', 'pele', 'liye', 'kaun', 'জন্য', 'কোনটা',
    'ভালো', 'কিনবো', 'নিবো', 'के', 'लिए', 'कौन', 'dry', 'oily',
  ]);
  // Keep need adjectives (dry/oily) — they are the signal, not stop words.
  stop.delete('dry');
  stop.delete('oily');
  const words = tokens(question).filter((w) => w.length > 2 && !stop.has(w));
  if (words.length === 0) return [];
  const scored = products.map((product) => {
    const hay = new Set([
      ...tokens(product.name),
      ...(product.tags ?? []).flatMap((t) => tokens(t)),
      ...tokens(product.description ?? ''),
    ]);
    let score = 0;
    for (const w of words) {
      if (hay.has(w)) score += 2;
      else if (w.length >= 5 && [...hay].some((h) => editDistance(w, h) <= 1)) score += 1;
    }
    if (score > 0 && isInStock(product) === true) score += 0.5;
    return { product, score };
  });
  return scored
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.product);
}

function productLine(p: ShopProduct, config: ChatlyConfig, lang: Lang): string {
  const currency = config.currency ?? '$';
  const bits = [`${p.name} — ${formatPrice(p.price, currency)}`];
  const stock = isInStock(p);
  if (stock !== null) bits.push(stockLine(p, lang));
  const size = sizeLine(p, lang);
  if (size) bits.push(size);
  if (p.rating !== undefined) {
    bits.push(`★ ${p.rating}${p.reviewCount ? ` (${p.reviewCount})` : ''}`);
  }
  if (p.description) bits.push(firstSentence(p.description));
  return bits.join(' ');
}

const COMPOUND_INTENTS: AnswerIntent[] = [
  'price', 'stock', 'size', 'delivery', 'payment', 'location', 'hours',
];

/**
 * Answer one customer question from the store's own data.
 * Pass the previous answer's `context` back in for conversation memory:
 * "how much is it?" then resolves to the last discussed product.
 */
export function answerQuestion(
  question: string,
  config: ChatlyConfig,
  context: ChatContext = {},
): ShopAnswer {
  const intent = detectIntent(question);
  // Two questions in one message: "price and delivery?" answers both.
  if (COMPOUND_INTENTS.includes(intent)) {
    const words = tokens(question);
    const normalized = normalize(question);
    let present = COMPOUND_INTENTS.filter((i) =>
      hasKeyword(words, normalized, INTENT_KEYWORDS[i as keyof typeof INTENT_KEYWORDS]),
    );
    // "delivery charge koto?" is one question: generic how-much words
    // (koto / quanto / কত) do not add a second price question.
    const genericPriceOnly = !/(price|cost|rate|mrp|dam|daam|দাম|मूल्य|कीमत|precio|preço|preco|valor)/.test(
      normalized,
    );
    if (present.length >= 2 && genericPriceOnly) {
      present = present.filter((i) => i !== 'price');
    }
    if (present.length >= 2) {
      const answers = present
        .slice(0, 3)
        .map((i) => answerSingle(question, config, context, i));
      const products: ShopProduct[] = [];
      for (const a of answers) {
        for (const p of a.products) {
          if (!products.some((x) => x.name === p.name)) products.push(p);
        }
      }
      const leadAnswer = answers.find((a) => a.offerLead);
      return {
        ...answers[0],
        text: answers.map((a) => a.text).join('\n'),
        products: products.slice(0, 4),
        offerLead: Boolean(leadAnswer),
        whatsappMessage: leadAnswer?.whatsappMessage,
        context: answers[answers.length - 1].context,
      };
    }
  }
  return answerSingle(question, config, context);
}

function answerSingle(
  question: string,
  config: ChatlyConfig,
  context: ChatContext,
  forcedIntent?: AnswerIntent,
): ShopAnswer {
  const currency = config.currency ?? '$';
  const lang: Lang =
    config.language && config.language !== 'auto' ? config.language : detectLanguage(question);
  const s = STRINGS[lang];
  const intent = forcedIntent ?? detectIntent(question);
  let matched = matchProducts(question, config.products);
  // Conversation memory: "how much is it?" / "এটার দাম কত?" with no product
  // named resolves to the last discussed product.
  const words = tokens(question);
  const usesPronoun = words.some((w) => PRONOUNS.includes(w));
  if (
    matched.length === 0 &&
    context.lastProduct &&
    (usesPronoun || ['price', 'stock', 'size', 'order'].includes(intent))
  ) {
    matched = [context.lastProduct];
  }
  const top = matched[0];

  const base = {
    intent,
    language: lang,
    products: [] as ShopProduct[],
    chips: defaultChips(lang),
    offerLead: false,
    context: {
      lastProduct: top ?? context.lastProduct,
      lastProducts: matched.length > 0 ? matched : context.lastProducts,
      lastIntent: intent,
    } as ChatContext,
  };
  const lead = (message: string): Partial<ShopAnswer> => ({
    offerLead: Boolean(config.whatsapp),
    whatsappMessage: message,
  });

  switch (intent) {
    case 'greeting':
      return { ...base, text: s.greeting(config.shopName) };
    case 'thanks':
      return { ...base, text: s.thanks };
    case 'identity':
      return {
        ...base,
        text: s.identity(config.shopName, Boolean(config.whatsapp)),
        ...(config.whatsapp ? lead("Hi, I'd like to talk to a person.") : {}),
      };

    case 'products': {
      if (config.products.length === 0) return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
      const shown = config.products.slice(0, 8).map((p) => p.name).join(', ');
      const more =
        config.products.length > 8 ? ` …and ${config.products.length - 8} more.` : '';
      return { ...base, text: s.catalogue(shown) + more, products: config.products.slice(0, 4) };
    }

    case 'price': {
      if (top) {
        const text = matched
          .slice(0, 3)
          .map((p) => s.priceOf(p.name, formatPrice(p.price, currency)))
          .join(' ');
        return { ...base, text, products: matched.slice(0, 3) };
      }
      if (config.products.length > 0) {
        const list = config.products
          .slice(0, 6)
          .map((p) => `${p.name} — ${formatPrice(p.price, currency)}`)
          .join('\n');
        return { ...base, text: s.pricesHead + list, products: config.products.slice(0, 4) };
      }
      return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
    }

    case 'stock': {
      if (top) {
        const unknownStock = isInStock(top) === null;
        return {
          ...base,
          text: stockLine(top, lang),
          products: [top],
          ...(unknownStock ? lead(`Hi, is ${top.name} in stock?`) : {}),
        };
      }
      const available = config.products.filter((p) => isInStock(p) === true);
      if (available.length > 0) {
        return {
          ...base,
          text: s.inStockList(available.map((p) => p.name).join(', ')),
          products: available.slice(0, 4),
        };
      }
      return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
    }

    case 'size': {
      if (top) {
        const line = sizeLine(top, lang);
        if (line) return { ...base, text: line, products: [top] };
        return { ...base, text: noInfoText(config, s, lang), products: [top], ...lead(question) };
      }
      const withSizes = config.products.filter((p) => (p.sizes?.length ?? 0) > 0);
      if (withSizes.length > 0) {
        const text = withSizes.map((p) => sizeLine(p, lang)).filter(Boolean).join(' ');
        return { ...base, text, products: withSizes.slice(0, 3) };
      }
      return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
    }

    case 'delivery': {
      const faqFirst = matchFaq(question, config.faqs ?? []);
      const asksCharge = /(charge|fee|cost|koto|কত|cuanto|cuánto|quanto|kitna|कितना)/.test(
        normalize(question),
      );
      if (faqFirst && !asksCharge) return { ...base, text: faqFirst.answer };
      const d = config.delivery;
      if (!d || (d.charge === undefined && !d.time && !d.areas)) {
        const faq = matchFaq(question, config.faqs ?? []);
        if (faq) return { ...base, text: faq.answer };
        return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
      }
      const parts: string[] = [];
      if (d.charge !== undefined) parts.push(s.deliveryCharge(formatPrice(d.charge, currency)));
      if (d.freeAbove !== undefined) parts.push(s.freeAbove(formatPrice(d.freeAbove, currency)));
      if (d.time) parts.push(s.deliveryTime(d.time));
      if (d.areas) parts.push(d.areas);
      return { ...base, text: parts.join(' ') };
    }

    case 'payment': {
      const payments = config.payments ?? [];
      if (payments.length === 0) return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
      return { ...base, text: s.payBy(payments.join(', ')) };
    }

    case 'order': {
      const part = top ? `${top.name} (${formatPrice(top.price, currency)})` : '';
      return {
        ...base,
        text: orderText(config, s, lang, part),
        products: top ? [top] : [],
        ...lead(
          top
            ? `Hi, I'd like to order ${top.name}. Price: ${formatPrice(top.price, currency)}.`
            : `Hi, I'd like to place an order.`,
        ),
      };
    }

    case 'location': {
      if (!config.address) return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
      return { ...base, text: s.address(config.address) };
    }

    case 'hours': {
      if (!config.hours) return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
      return { ...base, text: s.hours(config.hours) };
    }

    case 'recommend': {
      const picks = recommendMatches(question, config.products);
      const shown = (picks.length > 0 ? picks : matched).slice(0, 3);
      if (shown.length === 0) {
        return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
      }
      const text =
        s.recommendHead +
        '\n' +
        shown.map((p) => productLine(p, config, lang)).join('\n');
      return {
        ...base,
        text,
        products: shown,
        context: { ...base.context, lastProduct: shown[0], lastProducts: shown },
      };
    }

    case 'budget': {
      const budget = parseBudget(question);
      if (budget === null || config.products.length === 0) {
        return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
      }
      const within = config.products
        .filter((p) => p.price <= budget)
        .sort((a, b) => a.price - b.price);
      if (within.length === 0) {
        const cheapest = [...config.products].sort((a, b) => a.price - b.price)[0];
        return {
          ...base,
          text: s.budgetNone(
            formatPrice(budget, currency),
            `${cheapest.name} (${formatPrice(cheapest.price, currency)})`,
          ),
          products: [cheapest],
        };
      }
      const shown = within.slice(0, 4);
      const text =
        s.budgetHead(formatPrice(budget, currency)) +
        '\n' +
        shown.map((p) => productLine(p, config, lang)).join('\n');
      return {
        ...base,
        text,
        products: shown,
        context: { ...base.context, lastProduct: shown[0], lastProducts: shown },
      };
    }

    case 'compare': {
      const pair = matched.slice(0, 2);
      if (pair.length < 2) {
        // Only one (or none) named: recommend-style answer if a need is stated,
        // otherwise ask which two — never invent a comparison.
        const picks = recommendMatches(question, config.products).slice(0, 3);
        if (picks.length > 0) {
          return {
            ...base,
            intent: 'recommend',
            text:
              s.recommendHead +
              '\n' +
              picks.map((p) => productLine(p, config, lang)).join('\n'),
            products: picks,
            context: { ...base.context, lastProduct: picks[0], lastProducts: picks },
          };
        }
        return { ...base, text: noInfoText(config, s, lang), products: pair, ...lead(question) };
      }
      const [a, b] = pair;
      const parts = [
        s.compareHead,
        productLine(a, config, lang),
        productLine(b, config, lang),
      ];
      if (a.price !== b.price) parts.push(s.cheaper(a.price < b.price ? a.name : b.name));
      return {
        ...base,
        text: parts.join('\n'),
        products: pair,
        context: { ...base.context, lastProduct: a, lastProducts: pair },
      };
    }

    case 'policy': {
      const kind = policyKind(tokens(question), normalize(question)) ?? 'offer';
      const configured =
        kind === 'offer' ? config.offers : kind === 'returns' ? config.returns : config.warranty;
      if (configured) return { ...base, text: configured, products: top ? [top] : [] };
      const faq = matchFaq(question, config.faqs ?? []);
      if (faq) return { ...base, text: faq.answer, products: top ? [top] : [] };
      // Never invent a policy the store did not state.
      return { ...base, text: noInfoText(config, s, lang), products: top ? [top] : [], ...lead(question) };
    }

    case 'best': {
      const rated = config.products.filter((p) => p.rating !== undefined);
      if (rated.length > 0) {
        const shown = [...rated]
          .sort(
            (a, b) =>
              (b.rating ?? 0) * Math.log10((b.reviewCount ?? 0) + 10) -
              (a.rating ?? 0) * Math.log10((a.reviewCount ?? 0) + 10),
          )
          .slice(0, 3);
        return {
          ...base,
          text:
            s.bestHead +
            '\n' +
            shown.map((p) => productLine(p, config, lang)).join('\n'),
          products: shown,
          context: { ...base.context, lastProduct: shown[0], lastProducts: shown },
        };
      }
      const available = config.products.filter((p) => isInStock(p) === true);
      const shown = (available.length > 0 ? available : config.products).slice(0, 3);
      if (shown.length === 0) {
        return { ...base, text: noInfoText(config, s, lang), ...lead(question) };
      }
      return {
        ...base,
        text:
          s.bestNoData +
          '\n' +
          shown.map((p) => productLine(p, config, lang)).join('\n'),
        products: shown,
        context: { ...base.context, lastProduct: shown[0], lastProducts: shown },
      };
    }

    default: {
      const faq = matchFaq(question, config.faqs ?? []);
      if (faq) return { ...base, intent: 'product', text: faq.answer, products: top ? [top] : [] };
      const picks = recommendMatches(question, config.products).slice(0, 3);
      const needCue = /(^| )(for|jonno|para|liye)( |$)|জন্য|के लिए/.test(normalize(question));
      if (!top && needCue && picks.length > 0) {
        return {
          ...base,
          intent: 'recommend',
          text:
            s.recommendHead +
            '\n' +
            picks.map((p) => productLine(p, config, lang)).join('\n'),
          products: picks,
          context: { ...base.context, lastProduct: picks[0], lastProducts: picks },
        };
      }
      if (top) {
        const bits = [s.priceOf(top.name, formatPrice(top.price, currency)), stockLine(top, lang)];
        const size = sizeLine(top, lang);
        if (size) bits.push(size);
        if (top.description) bits.push(top.description);
        return { ...base, intent: 'product', text: bits.join(' '), products: [top] };
      }
      return { ...base, intent: 'unknown', text: unknownText(config, s, lang), ...lead(question) };
    }
  }
}

/**
 * Match a question against the store's FAQ. Keyword overlap with light
 * fuzzy matching, so "ferot deya jabe?" can still find "What is your return
 * policy?" when the FAQ mentions return/refund words. A single distinctive
 * long word is enough; short generic words need company.
 */
const FAQ_SYNONYMS: Record<string, string[]> = {
  ferot: ['return', 'refund'],
  return: ['ferot', 'refund'],
  refund: ['ferot', 'return'],
  chhar: ['discount', 'offer'],
  discount: ['chhar', 'offer'],
  offer: ['chhar', 'discount'],
  delivery: ['shipping', 'courier'],
  shipping: ['delivery', 'courier'],
  payment: ['pay', 'bkash', 'cash'],
  warranty: ['guarantee'],
  guarantee: ['warranty'],
};

export function matchFaq(
  question: string,
  faqs: Array<{ question: string; answer: string }>,
): { question: string; answer: string } | null {
  const rawWords = tokens(question).filter((w) => w.length > 2 && !GENERIC_WORDS.has(w));
  if (rawWords.length === 0) return null;
  const words = new Set(rawWords);
  for (const w of rawWords) for (const syn of FAQ_SYNONYMS[w] ?? []) words.add(syn);
  let best: { faq: (typeof faqs)[number]; score: number } | null = null;
  for (const faq of faqs) {
    const faqWords = [...new Set(tokens(faq.question).filter((w) => w.length > 2))];
    if (faqWords.length === 0) continue;
    let hits = 0;
    let distinctive = false;
    for (const fw of faqWords) {
      if (words.has(fw)) {
        hits += 1;
        if (fw.length >= 6) distinctive = true;
      } else if (
        fw.length >= 5 &&
        rawWords.some((w) => w.length >= 5 && editDistance(w, fw) <= 1)
      ) {
        hits += 0.5;
      }
    }
    const score = hits / faqWords.length;
    const ok = (hits >= 2 && score >= 0.3) || (distinctive && hits >= 1 && score >= 0.2);
    if (ok && (!best || score > best.score)) best = { faq, score };
  }
  return best?.faq ?? null;
}

export function whatsappLink(number: string, message: string): string {
  const digits = number.replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
