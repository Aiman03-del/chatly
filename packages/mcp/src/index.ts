#!/usr/bin/env node
/**
 * chatly-mcp — a small Model Context Protocol server (stdio, JSON-RPC 2.0).
 *
 * It helps AI coding tools (Claude Code, Cursor, …) install Chatly, the
 * free open-source chat widget for online stores. Paste a store link and
 * chatly_scan_store reads the site itself — products, prices, delivery,
 * payment, WhatsApp — so nobody types a catalogue into config.
 * No API key. The scan tool fetches the store URL you give it (SSRF-guarded).
 */

import { createInterface } from 'node:readline';
import { scanStore, summarizeScan, ScanError } from 'chatly-widget/scan';

const SERVER_NAME = 'chatly-mcp';
const SERVER_VERSION = '0.2.0';
const PROTOCOL_VERSION = '2024-11-05';

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: number | string | null;
  method: string;
  params?: Record<string, unknown>;
}

function send(payload: unknown): void {
  process.stdout.write(JSON.stringify(payload) + '\n');
}

function result(id: JsonRpcRequest['id'], value: unknown): void {
  send({ jsonrpc: '2.0', id: id ?? null, result: value });
}

function error(id: JsonRpcRequest['id'], code: number, message: string): void {
  send({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
}

function textResult(text: string) {
  return { content: [{ type: 'text', text }] };
}

/* ------------------------------- tools ------------------------------- */

interface ProductInput {
  name: string;
  price: number;
  stock?: number | boolean;
  sizes?: string[];
  variants?: string[];
  description?: string;
  tags?: string[];
}

interface ShopDetails {
  shopName: string;
  whatsapp?: string;
  currency?: string;
  language?: string;
  theme?: string;
  address?: string;
  hours?: string;
  deliveryCharge?: number;
  freeDeliveryAbove?: number;
  deliveryTime?: string;
  payments?: string[];
  products?: ProductInput[];
}

function buildConfig(details: ShopDetails): Record<string, unknown> {
  const config: Record<string, unknown> = {
    shopName: details.shopName,
    currency: details.currency ?? '$',
    language: details.language ?? 'auto',
    theme: details.theme ?? 'cream',
    products: details.products ?? [],
  };
  if (details.whatsapp) config.whatsapp = details.whatsapp;
  if (details.address) config.address = details.address;
  if (details.hours) config.hours = details.hours;
  if (details.payments?.length) config.payments = details.payments;
  const delivery: Record<string, unknown> = {};
  if (details.deliveryCharge !== undefined) delivery.charge = details.deliveryCharge;
  if (details.freeDeliveryAbove !== undefined) delivery.freeAbove = details.freeDeliveryAbove;
  if (details.deliveryTime) delivery.time = details.deliveryTime;
  if (Object.keys(delivery).length > 0) config.delivery = delivery;
  return config;
}

function generateConfig(args: Record<string, unknown>): string {
  const details = args as unknown as ShopDetails;
  if (!details.shopName) return 'Error: shopName is required.';
  const config = buildConfig(details);
  return [
    'Here is a ready-to-use Chatly config. Save it as `chatly.config.ts`:',
    '',
    '```ts',
    "import type { ChatlyConfig } from 'chatly-widget';",
    '',
    `export const chatlyConfig: ChatlyConfig = ${JSON.stringify(config, null, 2)};`,
    '```',
    '',
    'Notes:',
    '- Prices and stock are answered exactly as written here — Chatly never invents them.',
    '- Add more products to the `products` array any time; no other changes needed.',
    '- `language: "auto"` answers each customer in their own language (en, es, pt, hi, bn).',
  ].join('\n');
}

function installSnippet(args: Record<string, unknown>): string {
  const framework = String(args.framework ?? 'react').toLowerCase();
  const whatsapp = typeof args.whatsapp === 'string' ? args.whatsapp : undefined;
  const siteUrl = typeof args.siteUrl === 'string' ? args.siteUrl : undefined;
  const theme = typeof args.theme === 'string' ? args.theme : undefined;

  // Zero-config is the default: Chatly reads the page it sits on, so it can
  // be installed before products are even decided and keeps itself updated.
  // WhatsApp is optional — pass it only when the site doesn't show a number.
  const props: string[] = [];
  if (siteUrl) props.push(`siteUrl="${siteUrl}"`);
  if (whatsapp) props.push(`whatsapp="${whatsapp}"`);
  if (theme) props.push(`theme="${theme}"`);
  const propText = props.length > 0 ? ` ${props.join(' ')}` : '';

  if (framework === 'vanilla' || framework === 'html' || framework === 'script') {
    const mountArg = props.length > 0
      ? `{ ${props.map((p) => p.replace('=', ': ')).join(', ')} }`
      : '';
    return [
      'Add this before `</body>` on any website — no build step, no API key, no config:',
      '',
      '```html',
      '<script src="https://unpkg.com/chatly-widget/dist/chatly.global.js"></script>',
      '<script>',
      `  Chatly.mount(${mountArg});`,
      '</script>',
      '```',
      '',
      'Chatly reads the page itself: store name, products, prices, delivery,',
      'payment and WhatsApp (when the site shows one). Products added later',
      'are picked up automatically.',
    ].join('\n');
  }

  const useClient = framework === 'next' || framework === 'nextjs' ? "'use client';\n\n" : '';
  const where =
    framework === 'next' || framework === 'nextjs'
      ? 'Create `components/ChatlyWidget.tsx` and render `<ChatlyWidget />` in your root layout.'
      : 'Render `<ChatlyWidget />` once, near the root of your app.';
  return [
    'Install the package:',
    '',
    '```bash',
    'npm install chatly-widget',
    '```',
    '',
    where,
    '',
    '```tsx',
    useClient.trimEnd(),
    "import { Chatly } from 'chatly-widget';",
    '',
    'export function ChatlyWidget() {',
    `  return <Chatly${propText} />;`,
    '}',
    '```',
    '',
    'That is the whole setup. Chatly reads the page it sits on — store name,',
    'products, prices, stock, delivery, payment, and WhatsApp when the site',
    'shows one — so it can be installed before products are decided and',
    'keeps itself updated as the store changes. For full-site knowledge,',
    'run `npx chatly-widget scan <store-url> --out public/chatly.knowledge.json`',
    'and pass `siteUrl`. Manual config remains available as an advanced option.',
    'The widget styles ship inside the package — no extra CSS import needed.',
  ]
    .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
    .join('\n');
}

async function scanStoreTool(args: Record<string, unknown>): Promise<string> {
  const url = String(args.url ?? '').trim();
  if (!url) return 'Error: url is required — paste the store link, e.g. "yourstore.com".';
  const maxPages = typeof args.maxPages === 'number' ? args.maxPages : undefined;
  try {
    const knowledge = await scanStore(url, { maxPages });
    const lines = [
      summarizeScan(knowledge),
      '',
      'Learned knowledge (save as `public/chatly.knowledge.json`, then render',
      '`<Chatly siteUrl="' + knowledge.sourceUrl.replace(/\/$/, '') + '" />`,',
      'or simply render `<Chatly />` and it re-reads the page on every visit):',
      '',
      '```json',
      JSON.stringify(knowledge, null, 2),
      '```',
    ];
    if (knowledge.warnings.length > 0) {
      lines.push('', 'Notes:', ...knowledge.warnings.map((w) => `- ${w}`));
    }
    lines.push(
      '',
      'WhatsApp is optional: if the site shares a number it is used for leads;',
      'if not, Chatly answers honestly without asking for one.',
    );
    return lines.join('\n');
  } catch (err) {
    if (err instanceof ScanError) return `Chatly could not scan that store: ${err.message}`;
    throw err;
  }
}

function validateConfig(args: Record<string, unknown>): string {
  const config = (args.config ?? args) as Record<string, unknown>;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!config.shopName || typeof config.shopName !== 'string') {
    errors.push('shopName is required (string).');
  }
  if (!Array.isArray(config.products)) {
    errors.push('products is required (array, may be empty while you set up).');
  } else {
    config.products.forEach((raw, i) => {
      const p = raw as Record<string, unknown>;
      if (!p.name) errors.push(`products[${i}].name is required.`);
      if (typeof p.price !== 'number' || Number.isNaN(p.price)) {
        errors.push(`products[${i}].price must be a number.`);
      }
      if (p.stock === undefined) {
        warnings.push(`products[${i}] (${String(p.name ?? '?')}) has no stock — Chatly will say it doesn't know instead of guessing.`);
      }
    });
    if (config.products.length === 0) {
      warnings.push('products is empty — prefer zero-config <Chatly /> so products are read from the site itself.');
    }
  }
  if (!config.whatsapp) {
    warnings.push('No whatsapp number — optional. If the site shares one, Chatly detects it; without it, unknown questions get an honest answer with any contact route found on the site.');
  } else if (!/^\+?[\d\s-]{7,}$/.test(String(config.whatsapp))) {
    warnings.push('whatsapp does not look like a phone number with country code.');
  }
  if (!config.payments) warnings.push('No payments listed — payment questions will fall back to WhatsApp.');
  if (!config.delivery) warnings.push('No delivery info — delivery questions will fall back to WhatsApp.');
  const languages = ['auto', 'en', 'es', 'pt', 'hi', 'bn'];
  if (config.language && !languages.includes(String(config.language))) {
    errors.push(`language must be one of: ${languages.join(', ')}.`);
  }
  const themes = ['cream', 'green', 'ink'];
  if (config.theme && !themes.includes(String(config.theme))) {
    errors.push(`theme must be one of: ${themes.join(', ')}.`);
  }

  const lines: string[] = [];
  lines.push(errors.length === 0 ? '✅ Config is valid.' : '❌ Config has errors:');
  errors.forEach((e) => lines.push(`- ${e}`));
  if (warnings.length > 0) {
    lines.push('', 'Warnings (Chatly still works, but answers will be thinner):');
    warnings.forEach((w) => lines.push(`- ${w}`));
  }
  return lines.join('\n');
}

const TOOLS = [
  {
    name: 'chatly_scan_store',
    description:
      'Read a store website and learn its name, products, prices, stock, delivery, payment methods, FAQ and WhatsApp number (when the site shows one). Paste the store link — nobody types a catalogue. Returns a summary plus chatly.knowledge.json content.',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Store link, e.g. "yourstore.com" or "https://yourstore.com"' },
        maxPages: { type: 'number', description: 'Pages to read (default 25, max 60)' },
      },
      required: ['url'],
    },
  },
  {
    name: 'chatly_generate_config',
    description:
      'Advanced/manual: generate a Chatly config from typed store details. Prefer chatly_scan_store or zero-config <Chatly /> — products should be read from the site, not typed.',
    inputSchema: {
      type: 'object',
      properties: {
        shopName: { type: 'string', description: 'Store name shown in the chat header' },
        whatsapp: { type: 'string', description: 'WhatsApp number with country code, e.g. +15551234567' },
        currency: { type: 'string', description: 'Currency symbol, e.g. $, €, ₹, R$, ৳. Default $' },
        language: { type: 'string', enum: ['auto', 'en', 'es', 'pt', 'hi', 'bn'], description: 'Default auto' },
        theme: { type: 'string', enum: ['cream', 'green', 'ink'] },
        address: { type: 'string' },
        hours: { type: 'string', description: 'Opening hours, e.g. "Mon–Sat, 9am–9pm"' },
        deliveryCharge: { type: 'number' },
        freeDeliveryAbove: { type: 'number' },
        deliveryTime: { type: 'string', description: 'e.g. "2-3 days"' },
        payments: { type: 'array', items: { type: 'string' }, description: 'e.g. ["Card", "Cash on Delivery", "UPI", "Pix"]' },
        products: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              price: { type: 'number' },
              stock: { type: ['number', 'boolean'] },
              sizes: { type: 'array', items: { type: 'string' } },
              variants: { type: 'array', items: { type: 'string' } },
              description: { type: 'string' },
              tags: { type: 'array', items: { type: 'string' } },
            },
            required: ['name', 'price'],
          },
        },
      },
      required: ['shopName'],
    },
  },
  {
    name: 'chatly_install_snippet',
    description:
      'Produce copy-paste zero-config install code for Chatly in React, Next.js, or vanilla HTML. Chatly reads the page itself; WhatsApp is optional.',
    inputSchema: {
      type: 'object',
      properties: {
        framework: { type: 'string', enum: ['react', 'next', 'vanilla'], description: 'Default react' },
        siteUrl: { type: 'string', description: 'Optional store URL for full-site knowledge (chatly.knowledge.json)' },
        whatsapp: { type: 'string', description: 'Optional. Only when the site does not show a WhatsApp number' },
        theme: { type: 'string', enum: ['cream', 'green', 'ink'] },
      },
    },
  },
  {
    name: 'chatly_validate_config',
    description: 'Validate a Chatly config object and report errors and warnings before shipping.',
    inputSchema: {
      type: 'object',
      properties: {
        config: { type: 'object', description: 'The Chatly config object to validate' },
      },
      required: ['config'],
    },
  },
] as const;

async function callTool(name: string, args: Record<string, unknown>): Promise<string> {
  switch (name) {
    case 'chatly_scan_store':
      return scanStoreTool(args);
    case 'chatly_generate_config':
      return generateConfig(args);
    case 'chatly_install_snippet':
      return installSnippet(args);
    case 'chatly_validate_config':
      return validateConfig(args);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

/* ------------------------------ protocol ------------------------------ */

function handle(req: JsonRpcRequest): void {
  const { id, method, params } = req;
  const isNotification = id === undefined || id === null;

  switch (method) {
    case 'initialize':
      result(id, {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
      });
      return;
    case 'notifications/initialized':
    case 'notifications/cancelled':
      return;
    case 'ping':
      result(id, {});
      return;
    case 'tools/list':
      result(id, { tools: TOOLS });
      return;
    case 'tools/call': {
      const name = String(params?.name ?? '');
      const args = (params?.arguments ?? {}) as Record<string, unknown>;
      callTool(name, args)
        .then((text) => result(id, textResult(text)))
        .catch((err) =>
          result(id, {
            content: [{ type: 'text', text: `Error: ${err instanceof Error ? err.message : String(err)}` }],
            isError: true,
          }),
        );
      return;
    }
    default:
      if (!isNotification) error(id, -32601, `Method not found: ${method}`);
  }
}

const rl = createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handle(JSON.parse(trimmed) as JsonRpcRequest);
  } catch {
    error(null, -32700, 'Parse error');
  }
});
