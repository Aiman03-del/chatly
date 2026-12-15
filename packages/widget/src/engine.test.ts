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
