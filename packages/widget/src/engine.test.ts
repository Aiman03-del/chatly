import { describe, expect, it } from 'vitest';
import { answerQuestion, detectLanguage, formatPrice, whatsappLink } from './engine';
import type { ChatlyConfig } from './types';

const config: ChatlyConfig = {
  shopName: 'Dhaka Jersey House',
  currency: '৳',
  whatsapp: '+8801700000000',
  address: 'Shop 12, New Market, Dhaka',
  hours: '10am – 9pm, every day',
  delivery: { charge: 70, freeAbove: 2000, time: '2-3 days' },
  payments: ['Cash on Delivery', 'bKash', 'Nagad'],
  products: [
    {
      name: 'Argentina Home Jersey',
      price: 1250,
      stock: 14,
      sizes: ['M', 'L', 'XL'],
      tags: ['argentina', 'আর্জেন্টিনা'],
    },
    { name: 'Brazil Away Jersey', price: 1150, stock: 0, sizes: ['M', 'L'], tags: ['brazil'] },
    { name: 'Bangladesh Cricket Jersey', price: 950, sizes: ['S', 'M', 'L', 'XL'] },
  ],
};

describe('language detection', () => {
  it('detects Bangla script', () => {
    expect(detectLanguage('আর্জেন্টিনা জার্সির দাম কত?')).toBe('bn');
  });
  it('detects Banglish', () => {
    expect(detectLanguage('argentina jersey dam koto')).toBe('banglish');
  });
  it('detects English', () => {
    expect(detectLanguage('What is the price of the Argentina jersey?')).toBe('en');
  });
});

describe('price questions', () => {
  it('answers price in English with the exact configured price', () => {
    const a = answerQuestion('What is the price of Argentina Home Jersey?', config);
    expect(a.intent).toBe('price');
    expect(a.text).toContain('৳1,250');
    expect(a.products[0]?.name).toBe('Argentina Home Jersey');
  });
  it('answers price in Banglish', () => {
    const a = answerQuestion('argentina jersey dam koto?', config);
    expect(a.language).toBe('banglish');
    expect(a.text).toContain('৳1,250');
  });
  it('answers price in Bangla', () => {
    const a = answerQuestion('আর্জেন্টিনা জার্সির দাম কত?', config);
    expect(a.language).toBe('bn');
    expect(a.text).toContain('৳1,250');
  });
  it('lists prices when no product is named', () => {
    const a = answerQuestion('dam koto?', config);
    expect(a.text).toContain('৳1,250');
    expect(a.text).toContain('৳950');
  });
  it('tolerates a small typo in the product name', () => {
    const a = answerQuestion('argentinna jersey price?', config);
    expect(a.text).toContain('৳1,250');
  });
});

describe('stock questions', () => {
  it('reports in-stock with count', () => {
    const a = answerQuestion('Argentina jersey ache?', config);
    expect(a.intent).toBe('stock');
    expect(a.text).toContain('14');
  });
  it('reports out of stock honestly', () => {
    const a = answerQuestion('Is the Brazil jersey available?', config);
    expect(a.text.toLowerCase()).toContain('out of stock');
  });
  it('never invents stock when stock is not tracked', () => {
    const a = answerQuestion('Bangladesh cricket jersey ache?', config);
    expect(a.text).toContain('information nai');
    expect(a.offerLead).toBe(true);
  });
});

describe('size, delivery, payment', () => {
  it('answers sizes for a product', () => {
    const a = answerQuestion('Argentina jersey size ki ki ache?', config);
    expect(a.text).toContain('M');
    expect(a.text).toContain('XL');
  });
  it('answers delivery charge and free-above', () => {
    const a = answerQuestion('delivery charge koto?', config);
    expect(a.intent).toBe('delivery');
    expect(a.text).toContain('৳70');
    expect(a.text).toContain('৳2,000');
  });
  it('answers delivery in Bangla', () => {
    const a = answerQuestion('ডেলিভারি চার্জ কত?', config);
    expect(a.intent).toBe('delivery');
    expect(a.text).toContain('৳70');
  });
  it('answers payment methods including bKash', () => {
    const a = answerQuestion('bkash e payment kora jabe?', config);
    expect(a.intent).toBe('payment');
    expect(a.text).toContain('bKash');
    expect(a.text).toContain('Cash on Delivery');
  });
});

describe('order, location, hours, product list', () => {
  it('gives order steps and a WhatsApp lead with the product', () => {
    const a = answerQuestion('Argentina jersey order korbo', config);
    expect(a.intent).toBe('order');
    expect(a.offerLead).toBe(true);
    expect(a.whatsappMessage).toContain('Argentina Home Jersey');
    expect(a.whatsappMessage).toContain('৳1,250');
  });
  it('answers address', () => {
    const a = answerQuestion('dokan kothay?', config);
    expect(a.intent).toBe('location');
    expect(a.text).toContain('New Market');
  });
  it('answers opening hours', () => {
    const a = answerQuestion('kokhon khola thake?', config);
    expect(a.intent).toBe('hours');
    expect(a.text).toContain('10am');
  });
  it('lists products for "ki ki ache"', () => {
    const a = answerQuestion('ki ki ache?', config);
    expect(a.intent).toBe('products');
    expect(a.text).toContain('Argentina Home Jersey');
  });
});

describe('never invents', () => {
  it('falls back politely for unknown questions and offers WhatsApp', () => {
    const a = answerQuestion('Do you sell shoes for my wedding?', config);
    expect(a.intent).toBe('unknown');
    expect(a.offerLead).toBe(true);
    expect(a.text).not.toMatch(/৳\d/);
  });
  it('does not invent a delivery charge when none is configured', () => {
    const bare: ChatlyConfig = { shopName: 'Tiny Shop', products: config.products };
    const a = answerQuestion('delivery charge koto?', bare);
    expect(a.text).not.toMatch(/৳\d/);
  });
  it('does not invent payment methods when none are configured', () => {
    const bare: ChatlyConfig = { shopName: 'Tiny Shop', products: [] };
    const a = answerQuestion('bkash ache?', bare);
    expect(a.text).not.toContain('bKash,');
  });
  it('does not invent an address', () => {
    const bare: ChatlyConfig = { shopName: 'Tiny Shop', products: [] };
    const a = answerQuestion('address ki?', bare);
    expect(a.intent).toBe('location');
    expect(a.text.length).toBeGreaterThan(10);
    expect(a.text).not.toContain('Dhaka');
  });
});

describe('helpers', () => {
  it('formats prices', () => {
    expect(formatPrice(1250)).toBe('$1,250');
    expect(formatPrice(1250, '৳')).toBe('৳1,250');
    expect(formatPrice(70, '৳')).toBe('৳70');
  });
  it('builds a WhatsApp deep link with digits only', () => {
    const link = whatsappLink('+880 1700-000000', 'hello world');
    expect(link).toBe('https://wa.me/8801700000000?text=hello%20world');
  });
});

describe('worldwide locales', () => {
  const store: ChatlyConfig = {
    shopName: 'Northwind Store',
    whatsapp: '+15551234567',
    delivery: { charge: 5, freeAbove: 75, time: '2-3 days' },
    payments: ['Card', 'Cash on Delivery', 'UPI', 'Pix'],
    products: [
      { name: 'Trail Running Shoes', price: 89, stock: 20, sizes: ['42', '43', '44'] },
      { name: 'Canvas Backpack', price: 59, stock: 0 },
    ],
  };

  it('defaults to USD and English', () => {
    const a = answerQuestion('How much are the Trail Running Shoes?', store);
    expect(a.language).toBe('en');
    expect(a.text).toContain('$89');
  });

  it('keeps price and stock answers grammatical for plural product names', () => {
    const price = answerQuestion('How much are the Trail Running Shoes?', store);
    expect(price.text).toBe('Trail Running Shoes: $89.');
    expect(price.text).not.toContain('Shoes is');
    const stock = answerQuestion('Are the Trail Running Shoes available?', store);
    expect(stock.text).not.toContain('Shoes is');
    expect(stock.text).toContain('20');
  });

  it('honest fallback for an unknown product, with WhatsApp lead', () => {
    const a = answerQuestion('Do you sell bicycles?', store);
    expect(a.intent).toBe('unknown');
    expect(a.text).toContain("don't have that information");
    expect(a.text).not.toMatch(/\$\d/);
    expect(a.offerLead).toBe(true);
    expect(a.whatsappMessage).toContain('bicycles');
  });

  it('answers in Spanish', () => {
    const a = answerQuestion('¿Cuánto cuesta Trail Running Shoes?', store);
    expect(a.language).toBe('es');
    expect(a.intent).toBe('price');
    expect(a.text).toBe('Trail Running Shoes: $89.');
  });

  it('answers delivery in Portuguese', () => {
    const a = answerQuestion('Quanto custa a entrega?', store);
    expect(a.language).toBe('pt');
    expect(a.intent).toBe('delivery');
    expect(a.text).toContain('$5');
  });

  it('answers stock in Hindi', () => {
    const a = answerQuestion('Canvas Backpack स्टॉक में है?', store);
    expect(a.language).toBe('hi');
    expect(a.intent).toBe('stock');
    expect(a.text).toContain('नहीं');
  });

  it('respects a configured locale over detection', () => {
    const a = answerQuestion('Trail Running Shoes price?', { ...store, language: 'es' });
    expect(a.language).toBe('es');
  });

  it('never invents in other locales either', () => {
    const a = answerQuestion('¿Venden bicicletas?', store);
    expect(a.intent).toBe('unknown');
    expect(a.text).not.toMatch(/\$\d/);
  });
});

describe('identity questions', () => {
  it('answers "are you AI?" honestly in English', () => {
    const a = answerQuestion('Are you AI?', config);
    expect(a.intent).toBe('identity');
    expect(a.text).toContain('automated assistant');
    expect(a.text).toContain('not a human');
    expect(a.text).toContain('WhatsApp');
    expect(a.offerLead).toBe(true);
  });
  it('answers "who are you" and "what can you do"', () => {
    expect(answerQuestion('Who are you?', config).intent).toBe('identity');
    expect(answerQuestion('What can you do?', config).intent).toBe('identity');
    expect(answerQuestion('Are you a real person?', config).intent).toBe('identity');
  });
  it('does not mention WhatsApp when the store has none', () => {
    const noWa: ChatlyConfig = { ...config, whatsapp: undefined };
    const a = answerQuestion('Are you a bot?', noWa);
    expect(a.intent).toBe('identity');
    expect(a.text).not.toContain('WhatsApp');
    expect(a.offerLead).toBe(false);
  });
  it('answers in Bangla script', () => {
    const a = answerQuestion('তুমি কি AI?', config);
    expect(a.intent).toBe('identity');
    expect(a.language).toBe('bn');
    expect(a.text).toContain('মানুষ নই');
    expect(answerQuestion('আপনি কি মানুষ?', config).intent).toBe('identity');
  });
  it('answers in Banglish', () => {
    const a = answerQuestion('tumi ki ai?', config);
    expect(a.intent).toBe('identity');
    expect(a.language).toBe('banglish');
    expect(a.text).toContain('manush noi');
    expect(answerQuestion('apni ki manush?', config).intent).toBe('identity');
  });
  it('answers in Spanish, Portuguese and Hindi', () => {
    expect(answerQuestion('¿Eres un robot?', config).language).toBe('es');
    expect(answerQuestion('¿Eres un robot?', config).intent).toBe('identity');
    expect(answerQuestion('Quem é você?', config).intent).toBe('identity');
    expect(answerQuestion('तुम कौन हो?', config).intent).toBe('identity');
    expect(answerQuestion('tum kaun ho?', config).intent).toBe('identity');
  });
  it('shop questions still win over identity words', () => {
    const a = answerQuestion('Are you AI? What is the price of Argentina Home Jersey?', config);
    expect(a.intent).toBe('price');
    expect(a.text).toContain('৳1,250');
  });
  it('"how are you" gets the greeting, not the fallback', () => {
    expect(answerQuestion('How are you?', config).intent).toBe('greeting');
    expect(answerQuestion('kemon acho?', config).intent).toBe('greeting');
  });
});

describe('v0.3.0 improvements', () => {
  const skin: ChatlyConfig = {
    shopName: 'Glow Skin Co',
    currency: '$',
    whatsapp: '+15551234567',
    delivery: { charge: 5, freeAbove: 50, time: '2-3 days' },
    payments: ['Card', 'Cash on Delivery'],
    offers: 'Use code GLOW10 for 10% off your first order.',
    returns: 'Unused items can be returned within 14 days for a full refund.',
    products: [
      {
        name: 'HydraGlow Serum', price: 29, stock: 12, sizes: ['30ml', '50ml'],
        tags: ['serum', 'dry skin', 'hydrating'],
        description: 'A hydrating serum for dry skin.',
        rating: 4.8, reviewCount: 320,
      },
      {
        name: 'Rose Radiance Cream', price: 35, stock: 8, sizes: ['50ml'],
        tags: ['cream', 'dry skin', 'moisturizer'],
        description: 'A rich cream for dry skin.',
        rating: 4.6, reviewCount: 140,
      },
      {
        name: 'Gentle Foam Cleanser', price: 19, stock: 20,
        tags: ['cleanser', 'oily skin'],
        description: 'A gentle cleanser for oily skin.',
        rating: 4.9, reviewCount: 40,
      },
      { name: 'Rose Water Toner', price: 17, stock: 0, tags: ['toner'] },
    ],
    faqs: [
      { question: 'What is your return policy?', answer: 'Returns are accepted within 14 days.' },
      { question: 'Do you ship nationwide?', answer: 'Yes, we ship nationwide.' },
    ],
  };

  it('1. remembers the last product for follow-ups', () => {
    const first = answerQuestion('Tell me about HydraGlow Serum', skin);
    expect(first.context.lastProduct?.name).toBe('HydraGlow Serum');
    const follow = answerQuestion('How much is it?', skin, first.context);
    expect(follow.intent).toBe('price');
    expect(follow.text).toContain('$29');
    const bn = answerQuestion('এটার দাম কত?', skin, first.context);
    expect(bn.text).toContain('$29');
  });

  it('2. tolerates typos and new phrasings', () => {
    expect(answerQuestion('delivry charge?', skin).intent).toBe('delivery');
    expect(answerQuestion('paymnt options?', skin).intent).toBe('payment');
    expect(answerQuestion('serum ta ache naki?', skin).intent).toBe('stock');
  });

  it('3. answers two questions in one message', () => {
    const a = answerQuestion('What is the price of HydraGlow Serum and what is the delivery charge?', skin);
    expect(a.text).toContain('$29');
    expect(a.text).toContain('$5');
    const b = answerQuestion('delivery charge koto?', skin);
    expect(b.intent).toBe('delivery');
  });

  it('4. recommends by need (dry skin, Banglish too)', () => {
    const a = answerQuestion('What do you recommend for dry skin?', skin);
    expect(a.intent).toBe('recommend');
    expect(a.products.map((p) => p.name)).toContain('HydraGlow Serum');
    const b = answerQuestion('dry skin er jonno konta bhalo hobe?', skin);
    expect(b.products.length).toBeGreaterThan(0);
    expect(b.products[0]?.tags?.join(' ')).toContain('dry');
  });

  it('5. lists products within a budget, honestly when none fit', () => {
    const a = answerQuestion('What do you have under $20?', skin);
    expect(a.intent).toBe('budget');
    expect(a.text).toContain('Gentle Foam Cleanser');
    expect(a.text).not.toContain('HydraGlow Serum —');
    const b = answerQuestion('10 dollar er moddhe ki ache?', skin);
    expect(b.intent).toBe('budget');
    expect(b.text).toContain('Rose Water Toner');
    const c = answerQuestion('under $5 anything?', skin);
    expect(c.text).toContain('lowest-priced');
  });

  it('6. compares two named products side by side', () => {
    const a = answerQuestion('HydraGlow Serum or Rose Radiance Cream, which is better?', skin);
    expect(a.intent).toBe('compare');
    expect(a.text).toContain('$29');
    expect(a.text).toContain('$35');
    expect(a.text).toContain('costs less');
    expect(a.products).toHaveLength(2);
  });

  it('7. answers offer/return from config, never invents policy', () => {
    const offer = answerQuestion('Any discount offer?', skin);
    expect(offer.intent).toBe('policy');
    expect(offer.text).toContain('GLOW10');
    const ret = answerQuestion('Can I return it for a refund?', skin);
    expect(ret.text).toContain('14 days');
    const bare: ChatlyConfig = { shopName: 'Bare', whatsapp: '+1555', products: skin.products };
    const none = answerQuestion('What is your warranty?', bare);
    expect(none.intent).toBe('policy');
    expect(none.text).not.toMatch(/year|month|day/i);
    expect(none.offerLead).toBe(true);
  });

  it('8. best/popular uses ratings, honest without rating data', () => {
    const a = answerQuestion('What is your best seller?', skin);
    expect(a.intent).toBe('best');
    expect(a.products[0]?.name).toBe('HydraGlow Serum');
    const noRatings: ChatlyConfig = {
      ...skin,
      products: skin.products.map(({ rating, reviewCount, ...p }) => p),
    };
    const b = answerQuestion('সবচেয়ে ভালো কোনটা?', noRatings);
    expect(b.intent).toBe('best');
    expect(b.text).toContain('তথ্য আমার কাছে নেই');
  });

  it('12. FAQ matching is stronger (synonyms + single distinctive word)', () => {
    const bare: ChatlyConfig = { ...skin, returns: undefined };
    const a = answerQuestion('ferot deya jabe?', bare);
    expect(a.text).toContain('Returns are accepted');
    const b = answerQuestion('nationwide ship koren?', skin);
    expect(b.text).toContain('ship nationwide');
  });

  it('identity still works after the new intents', () => {
    expect(answerQuestion('Are you AI?', skin).intent).toBe('identity');
    expect(answerQuestion('তুমি কি মানুষ?', skin).intent).toBe('identity');
  });
});
