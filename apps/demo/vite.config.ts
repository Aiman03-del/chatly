import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleScan } from './src/server/scanHandler';

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * Local dev stand-in for the Vercel function in api/scan.ts — same handler,
 * same SSRF protections. Set CHATLY_SCAN_ALLOW_PRIVATE=1 locally to scan the
 * bundled sample store on localhost; never set it in production.
 */
function scanApiPlugin(): Plugin {
  return {
    name: 'chatly-scan-api',
    configureServer(server) {
      server.middlewares.use('/api/scan', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ error: 'POST a store link as { "url": "yourstore.com" }.' }));
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
          if (body.length > 16_384) req.destroy();
        });
        req.on('end', async () => {
          let payload: unknown = null;
          try {
            payload = JSON.parse(body);
          } catch {
            payload = null;
          }
          const { status, body: responseBody } = await handleScan(payload);
          res.statusCode = status;
          res.setHeader('content-type', 'application/json');
          res.setHeader('cache-control', 'no-store');
          res.end(JSON.stringify(responseBody));
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), scanApiPlugin()],
  resolve: {
    alias: [
      {
        find: /^chatly\/scan$/,
        replacement: path.resolve(here, '../../packages/widget/src/scan.ts'),
      },
      {
        find: /^chatly$/,
        replacement: path.resolve(here, '../../packages/widget/src/index.tsx'),
      },
    ],
  },
});
