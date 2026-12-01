import path from 'node:path';
import { fileURLToPath } from 'node:url';

const isProduction = process.env.NODE_ENV === 'production';
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const config = {
  // API_PORT wins over PORT: tools that start the whole dev setup often set
  // PORT for the website, and the API must not take that port.
  port: Number(process.env.API_PORT || process.env.PORT) || 4000,
  dbPath: process.env.DB_PATH || path.join(rootDir, 'data', 'store.db'),
  // Comma-separated list of origins allowed to call the API from a browser.
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  // Uploaded product photos. Served by the API at /uploads.
  uploadsDir: process.env.UPLOADS_DIR || path.join(rootDir, 'data', 'uploads'),
  // Password for /admin. In development it defaults to "admin"; in production
  // the admin panel stays disabled until ADMIN_PASSWORD is set.
  adminPassword: process.env.ADMIN_PASSWORD || (isProduction ? '' : 'admin'),
  // The built-in "admin" password is only accepted from this computer, so a
  // server started without NODE_ENV=production isn't open to the internet.
  adminPasswordIsDefault: !process.env.ADMIN_PASSWORD,
  // Set when the API runs behind a reverse proxy (nginx, a load balancer), so
  // rate limits see each visitor's address: "1" for one proxy, or "loopback".
  trustProxy: process.env.TRUST_PROXY || false,
  isProduction,
  // Signs admin sessions. In production, without it a random key is used and
  // sessions end when the API restarts.
  adminSecret: process.env.ADMIN_SECRET || '',
  defaultLang: 'az',
  supportedLangs: ['az', 'en'],
};
