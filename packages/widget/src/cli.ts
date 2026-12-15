#!/usr/bin/env node
/**
 * chatly CLI.
 *
 *   npx chatly-widget scan yourstore.com
 *   npx chatly-widget scan https://yourstore.com --out public/chatly.knowledge.json
 *
 * Reads the store website and writes what Chatly learned — products,
 * prices, delivery, payment, WhatsApp — as JSON. Nobody types a catalogue.
 */

import { writeFile } from 'node:fs/promises';
import { scanStore, summarizeScan, ScanError } from './scan';

const HELP = `Chatly — paste your store link, Chatly reads it and answers your customers.

Usage:
  npx chatly-widget scan <store-url> [--out <file>] [--max-pages <n>] [--whatsapp <number>]

Options:
  --out <file>        Where to write the learned knowledge.
                      Default: chatly.knowledge.json
                      Tip: put it in your public/ folder and render
                      <Chatly siteUrl="https://yourstore.com" /> — or just
                      render <Chatly /> and it reads the page itself.
  --max-pages <n>     Pages to read (default 25, max 60).
  --whatsapp <number> Optional. Only used if your site doesn't already
                      show a WhatsApp number; Chatly works without it.
  --help              Show this help.

Examples:
  npx chatly-widget scan yourstore.com
  npx chatly-widget scan https://yourstore.com --out public/chatly.knowledge.json
`;

function argValue(args: string[], flag: string): string | undefined {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(HELP);
    return;
  }
  const [command, url] = args;
  if (command !== 'scan' || !url) {
    console.error(`Unknown command: ${args.join(' ')}\n`);
    console.error(HELP);
    process.exitCode = 1;
    return;
  }
  const out = argValue(args, '--out') ?? 'chatly.knowledge.json';
  const maxPages = Number(argValue(args, '--max-pages') ?? 25);
  const whatsapp = argValue(args, '--whatsapp');

  console.log(`Reading ${url} …`);
  const knowledge = await scanStore(url, {
    maxPages: Number.isFinite(maxPages) ? maxPages : 25,
  });
  if (whatsapp && !knowledge.store.whatsapp) {
    knowledge.store.whatsapp = whatsapp.startsWith('+') ? whatsapp : `+${whatsapp.replace(/\D/g, '')}`;
    knowledge.summary.hasWhatsapp = true;
      }
  await writeFile(out, JSON.stringify(knowledge, null, 2) + '\n', 'utf8');
  console.log(summarizeScan(knowledge));
  for (const warning of knowledge.warnings) console.log(`Note: ${warning}`);
  console.log(`\nWrote ${out}`);
  console.log('Re-run this whenever products or prices change — or render <Chatly /> with no');
  console.log('config and it re-reads the page on every visit.');
}

main().catch((err) => {
  if (err instanceof ScanError) {
    console.error(`Chatly could not scan that store: ${err.message}`);
  } else {
    console.error(err instanceof Error ? err.message : String(err));
  }
  process.exitCode = 1;
});
