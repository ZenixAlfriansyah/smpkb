import type { MiddlewareHandler } from 'hono';
import { ApiError } from '../lib/http';

// Pembatas per-isolate (best effort). Untuk perlindungan terdistribusi, tambahkan
// aturan Rate Limiting di Cloudflare WAF (lihat README).
const hits = new Map<string, { n: number; reset: number }>();
export const rateLimit = (name: string, limit: number, windowMs: number): MiddlewareHandler => async (c, next) => {
  const ip = c.req.header('CF-Connecting-IP') ?? 'local';
  const key = `${name}:${ip}`;
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.reset < now) hits.set(key, { n: 1, reset: now + windowMs });
  else if (++cur.n > limit) {
    c.header('Retry-After', String(Math.ceil((cur.reset - now) / 1000)));
    throw new ApiError(429, 'RATE_LIMITED', 'Terlalu banyak permintaan. Coba lagi beberapa saat lagi.');
  }
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  await next();
};
