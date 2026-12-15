import { scanStore, ScanError } from 'chatly-widget/scan';

/**
 * Shared scan endpoint logic for the demo.
 * Used by the Vercel serverless function (api/scan.ts) in production and by
 * Vite middleware in local dev — same SSRF protections either way.
 */

export interface ScanResponse {
  status: number;
  body: Record<string, unknown>;
}

export async function handleScan(
  payload: unknown,
  opts: { allowPrivate?: boolean } = {},
): Promise<ScanResponse> {
  const url =
    payload && typeof payload === 'object' ? String((payload as Record<string, unknown>).url ?? '') : '';
  if (!url.trim()) {
    return { status: 400, body: { error: 'Paste your store link first.' } };
  }
  try {
    const knowledge = await scanStore(url, {
      maxPages: 25,
      timeoutMs: 8000,
      maxBytes: 2_000_000,
      concurrency: 4,
      // Local development only (sample store on localhost). Never set in production.
      allowPrivate: opts.allowPrivate ?? process.env.CHATLY_SCAN_ALLOW_PRIVATE === '1',
    });
    return { status: 200, body: { knowledge } };
  } catch (err) {
    if (err instanceof ScanError) {
      const status = err.code === 'blocked' || err.code === 'invalid_url' ? 400 : 502;
      return { status, body: { error: err.message, code: err.code } };
    }
    return { status: 500, body: { error: 'Something went wrong while reading that store. Try again.' } };
  }
}
