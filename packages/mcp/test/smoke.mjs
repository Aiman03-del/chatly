// Smoke test: spawn the MCP server and speak JSON-RPC over stdio.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const server = spawn('node', [path.join(here, '..', 'dist', 'index.js')], {
  stdio: ['pipe', 'pipe', 'inherit'],
});

const responses = new Map();
let buffer = '';
server.stdout.on('data', (chunk) => {
  buffer += chunk.toString();
  let idx;
  while ((idx = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id !== undefined && msg.id !== null) responses.set(msg.id, msg);
  }
});

function send(payload) {
  server.stdin.write(JSON.stringify(payload) + '\n');
}

async function waitFor(id, timeoutMs = 5000) {
  const start = Date.now();
  while (!responses.has(id)) {
    if (Date.now() - start > timeoutMs) throw new Error(`Timed out waiting for response ${id}`);
    await new Promise((r) => setTimeout(r, 25));
  }
  return responses.get(id);
}

function assert(cond, label) {
  if (!cond) throw new Error(`Assertion failed: ${label}`);
  console.log(`  ok - ${label}`);
}

try {
  send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'smoke', version: '0.0.1' } } });
  const init = await waitFor(1);
  assert(init.result.serverInfo.name === 'chatly-mcp', 'initialize returns serverInfo');

  send({ jsonrpc: '2.0', method: 'notifications/initialized' });

  send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const list = await waitFor(2);
  const names = list.result.tools.map((t) => t.name);
  assert(names.includes('chatly_scan_store'), 'tools/list has scan_store');
  assert(names.includes('chatly_generate_config'), 'tools/list has generate_config');
  assert(names.includes('chatly_install_snippet'), 'tools/list has install_snippet');
  assert(names.includes('chatly_validate_config'), 'tools/list has validate_config');

  send({
    jsonrpc: '2.0', id: 3, method: 'tools/call',
    params: {
      name: 'chatly_generate_config',
      arguments: {
        shopName: 'Northwind Store',
        whatsapp: '+15551234567',
        deliveryCharge: 5,
        payments: ['Card', 'Cash on Delivery'],
        products: [{ name: 'Trail Running Shoes', price: 89, stock: 20, sizes: ['42', '43'] }],
      },
    },
  });
  const gen = await waitFor(3);
  const genText = gen.result.content[0].text;
  assert(genText.includes('Northwind Store'), 'generate_config includes shop name');
  assert(genText.includes('Trail Running Shoes'), 'generate_config includes product');

  send({
    jsonrpc: '2.0', id: 4, method: 'tools/call',
    params: { name: 'chatly_install_snippet', arguments: { framework: 'next' } },
  });
  const snippet = await waitFor(4);
  assert(snippet.result.content[0].text.includes("from 'chatly-widget'"), 'next snippet imports chatly');
  assert(snippet.result.content[0].text.includes("'use client'"), 'next snippet has use client');
  assert(snippet.result.content[0].text.includes('return <Chatly />'), 'next snippet is zero-config');

  send({
    jsonrpc: '2.0', id: 5, method: 'tools/call',
    params: { name: 'chatly_validate_config', arguments: { config: { products: [{ name: 'X' }] } } },
  });
  const validation = await waitFor(5);
  assert(validation.result.content[0].text.includes('shopName is required'), 'validate catches missing shopName');

  send({
    jsonrpc: '2.0', id: 6, method: 'tools/call',
    params: { name: 'chatly_scan_store', arguments: { url: 'http://127.0.0.1:8080/' } },
  });
  const scan = await waitFor(6);
  assert(/private|Refusing/i.test(scan.result.content[0].text), 'scan_store blocks private addresses');

  console.log('chatly-mcp smoke test: all passed');
} finally {
  server.stdin.end();
  server.kill();
}
