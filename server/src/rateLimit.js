import { HttpError } from './errors.js';

/**
 * Allows `max` requests per visitor address in each `windowMs`; after that the
 * request fails with 429 and a Retry-After header. Counts live in memory, which
 * suits a single API process.
 */
export function rateLimit({ max, windowMs, message }) {
  const hits = new Map();

  // Drop expired entries now and then so the map can't grow without bound.
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (now >= entry.resetAt) hits.delete(key);
  }, windowMs);
  sweep.unref();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip ?? 'unknown';
    let entry = hits.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      throw new HttpError(429, message);
    }
    next();
  };
}
