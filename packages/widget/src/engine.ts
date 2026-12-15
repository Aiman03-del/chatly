import type {
  AnswerIntent,
  ChatlyConfig,
  DetectedLanguage,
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
  'saiz', 'dhonnobad', 'tumi', 'apni', 'manush', 'tomar', 'apnar', 'korte', 'paro', 'paren', 'kemon', 'acho', 'achen',
]);
const SPANISH_WORDS = new Set([
  'precio', 'cuanto', 'cuánto', 'cuesta', 'tienen', 'envio', 'envío',
  'gracias', 'hola', 'comprar', 'pedido', 'disponible', 'talla', 'eres', 'quien', 'quién', 'llamas',
]);
const PORTUGUESE_WORDS = new Set([
  'preco', 'preço', 'quanto', 'custa', 'entrega', 'frete', 'obrigado',
  'obrigada', 'ola', 'olá', 'comprar', 'pedido', 'estoque', 'tamanho', 'voce', 'você', 'quem', 'nome', 'robô',
]);
const HINGLISH_WORDS = new Set([
  'kitna', 'kitne', 'chahiye', 'milega', 'bhejo', 'dukan', 'kab', 'hai', 'tum', 'aap', 'kaun', 'insaan', 'kaise',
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

const INTENT_KEYWORDS: Record<Exclude<AnswerIntent, 'product' | 'unknown' | 'identity'>, string[]> = {
  greeting: [
    'hi', 'hello', 'hey', 'hola', 'ola', 'olá', 'namaste', 'salam', 'assalamu',
    'হাই', 'হ্যালো', 'সালাম', 'আসসালামু', 'नमस्ते',
    'how are you', 'how r u', 'kemon acho', 'kemon achen', 'কেমন আছো', 'কেমন আছেন',
    'cómo estás', 'como estas', 'como você está', 'como voce esta',
    'कैसे हो', 'कैसे हैं', 'kaise ho',
  ],
  price: [
    'price', 'cost', 'how much', 'precio', 'cuanto', 'cuánto', 'cuesta',
    'preco', 'preço', 'quanto', 'custa', 'kitna', 'kitne', 'dam', 'daam', 'koto',
    'দাম', 'কত', 'মূল্য', 'कीमत', 'कितना', 'दाम',
  ],
  stock: [
    'stock', 'available', 'in stock', 'disponible', 'estoque', 'disponível',
    'ache', 'ase', 'pawa', 'milega', 'আছে', 'স্টক', 'उपलब्ध', 'है',
  ],
  size: ['size', 'sizes', 'talla', 'tamanho', 'saiz', 'সাইজ', 'आकार', 'साइज़'],
  delivery: [
    'delivery', 'shipping', 'courier', 'envio', 'envío', 'entrega', 'frete',
    'pathano', 'charge', 'ডেলিভারি', 'কুরিয়ার', 'डिलीवरी', 'भेजना',
  ],
  payment: [
    'payment', 'pay', 'card', 'cash', 'cod', 'upi', 'pix', 'bkash', 'nagad',
    'pago', 'tarjeta', 'pagamento', 'cartão', 'cartao', 'পেমেন্ট', 'বিকাশ',
    'नगद', 'भुगतान', 'पेमेंट',
  ],
  order: [
    'order', 'buy', 'comprar', 'pedido', 'pedir', 'kinbo', 'kinte', 'lagbe',
    'chahiye', 'অর্ডার', 'কিনবো', 'लागবে', 'ऑर्डर', 'खरीदना', 'चाहिए',
  ],
  location: [
    'address', 'location', 'where', 'direccion', 'dirección', 'endereco',
    'endereço', 'dokan', 'kothay', 'dukan', 'ঠিকানা', 'কোথায়', 'पता', 'कहाँ',
  ],
  hours: [
    'open', 'close', 'hours', 'horario', 'horário', 'kokhon', 'kab', 'খোলা',
    'বন্ধ', 'कब', 'खुला',
  ],
  products: [
    'products', 'collection', 'catalog', 'list', 'productos', 'produtos',
    'কালেকশন', 'उत्पाद',
  ],
  thanks: ['thanks', 'thank', 'gracias', 'obrigado', 'obrigada', 'dhonnobad', 'ধন্যবাদ', 'धन्यवाद', 'शुक्रिया'],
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

function hasKeyword(words: string[], normalized: string, keywords: string[]): boolean {
  return keywords.some((k) => (k.includes(' ') ? normalized.includes(k) : words.includes(k)));
}

export function detectIntent(text: string): AnswerIntent {
  const words = tokens(text);
  const normalized = normalize(text);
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

export function answerQuestion(question: string, config: ChatlyConfig): ShopAnswer {
  const currency = config.currency ?? '$';
  const lang: Lang =
    config.language && config.language !== 'auto' ? config.language : detectLanguage(question);
  const s = STRINGS[lang];
  const intent = detectIntent(question);
  const matched = matchProducts(question, config.products);
  const top = matched[0];

  const base = {
    intent,
    language: lang,
    products: [] as ShopProduct[],
    chips: defaultChips(lang),
    offerLead: false,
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
      const d = config.delivery;
      if (!d || (d.charge === undefined && !d.time && !d.areas)) {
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

    default: {
      const faq = matchFaq(question, config.faqs ?? []);
      if (faq) return { ...base, intent: 'product', text: faq.answer, products: top ? [top] : [] };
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

/** Match a question against FAQ learned from the store site. */
export function matchFaq(
  question: string,
  faqs: Array<{ question: string; answer: string }>,
): { question: string; answer: string } | null {
  const words = new Set(tokens(question).filter((w) => w.length > 2 && !GENERIC_WORDS.has(w)));
  if (words.size === 0) return null;
  let best: { faq: (typeof faqs)[number]; score: number } | null = null;
  for (const faq of faqs) {
    const faqWords = tokens(faq.question).filter((w) => w.length > 2);
    if (faqWords.length === 0) continue;
    const hits = faqWords.filter((w) => words.has(w)).length;
    const score = hits / faqWords.length;
    if (hits >= 2 && score >= 0.4 && (!best || score > best.score)) best = { faq, score };
  }
  return best?.faq ?? null;
}

export function whatsappLink(number: string, message: string): string {
  const digits = number.replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
