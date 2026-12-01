import crypto from 'node:crypto';
import { config } from './config.js';
import { HttpError } from './errors.js';

const SESSION_MS = 12 * 60 * 60 * 1000;
// In development the key comes from the password, so sessions survive the
// API's reload-on-change. In production, set ADMIN_SECRET to keep sessions
// across restarts; otherwise a random key is used.
const secret =
  config.adminSecret ||
  (process.env.NODE_ENV === 'production'
    ? crypto.randomBytes(32).toString('hex')
    : crypto.createHash('sha256').update(`depot-dev-admin:${config.adminPassword}`).digest('hex'));

const sign = (payload) => crypto.createHmac('sha256', secret).update(payload).digest('base64url');

// Compares fixed-length digests, so neither the content nor the length of the
// secret leaks through how long the comparison takes.
function safeEqual(a, b) {
  const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();
  return crypto.timingSafeEqual(digest(a), digest(b));
}

/** A signed, expiring session token: base64url(json).signature */
export function createToken(now = Date.now()) {
  const expiresAt = now + SESSION_MS;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp: expiresAt })).toString('base64url');
  return { token: `${payload}.${sign(payload)}`, expiresAt };
}

export function verifyToken(token, now = Date.now()) {
  const [payload, signature] = String(token ?? '').split('.');
  if (!payload || !signature || !safeEqual(signature, sign(payload))) return false;
  try {
    const { role, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return role === 'admin' && Number(exp) > now;
  } catch {
    return false;
  }
}

export function passwordMatches(password) {
  return Boolean(config.adminPassword) && typeof password === 'string' && safeEqual(password, config.adminPassword);
}

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/** A request made on this computer, not relayed by a proxy. */
export function isLocalRequest(req) {
  return LOOPBACK.has(req.socket?.remoteAddress) && !req.get('x-forwarded-for') && !req.get('forwarded');
}

export function adminEnabled() {
  return Boolean(config.adminPassword);
}

export function requireAdmin(req, res, next) {
  if (!adminEnabled()) throw new HttpError(503, 'The admin panel is turned off. Set ADMIN_PASSWORD to turn it on.');
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!verifyToken(token)) throw new HttpError(401, 'Sign in to continue.');
  next();
}

/**
 * Slows down password guessing: after `max` failed sign-ins from one address
 * within `windowMs`, further attempts get 429 until the window passes.
 */
export function loginLimiter({ max = 10, windowMs = 15 * 60 * 1000 } = {}) {
  const failures = new Map();

  const check = (key, now = Date.now()) => {
    const entry = failures.get(key);
    if (entry && now - entry.since > windowMs) failures.delete(key);
    if ((failures.get(key)?.count ?? 0) >= max) {
      throw new HttpError(429, 'Too many failed sign-ins. Try again in 15 minutes.');
    }
  };
  const fail = (key, now = Date.now()) => {
    const entry = failures.get(key) ?? { count: 0, since: now };
    entry.count += 1;
    failures.set(key, entry);
  };
  const reset = (key) => failures.delete(key);

  return { check, fail, reset };
}
