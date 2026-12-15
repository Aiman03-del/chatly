import { handleScan } from '../src/server/scanHandler.js';

/**
 * Vercel serverless function: POST /api/scan { url }
 * Fetches the store server-side (browsers cannot, due to CORS) with the
 * scanner's SSRF protections: public http/https only, private/metadata
 * addresses blocked after DNS + on redirects, size/time/page caps.
 */
export default async function handler(
  req: { method?: string; body?: unknown },
  res: {
    status: (code: number) => { json: (body: unknown) => void };
    setHeader: (name: string, value: string) => void;
  },
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST a store link as { "url": "yourstore.com" }.' });
    return;
  }
  const payload = typeof req.body === 'string' ? safeJson(req.body) : req.body;
  const { status, body } = await handleScan(payload);
  res.setHeader('cache-control', 'no-store');
  res.status(status).json(body);
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
