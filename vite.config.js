import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { HERO_SIZES, HOME_HERO_IMAGE } from './src/utils/lcp.js';

const API_PORT = process.env.API_PORT || 4000;
const API = `http://localhost:${API_PORT}`;

/**
 * When the API isn't running, Vite's proxy prints a full stack trace for every
 * request. This prints one short line instead (at most every few seconds) and
 * answers the browser with a JSON 503 the site already knows how to show.
 */
function quietProxy() {
  let lastWarning = 0;
  return (proxy) => {
    proxy.on('error', (error, req, res) => {
      if (Date.now() - lastWarning > 5000) {
        lastWarning = Date.now();
        console.warn(`[proxy] The API at ${API} isn't answering (${error.code || error.message}). Is it running?`);
      }
      if (res && typeof res.writeHead === 'function' && !res.headersSent) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'The store API is not running.' }));
      }
    });
  };
}

/**
 * Lets the browser find the home page's largest image (the first hero photo)
 * in the HTML itself, at high priority, instead of only after the scripts run
 * and the slides arrive from the API.
 *
 * The preload belongs on the home page only; anywhere else it would download a
 * photo the page never shows. So:
 * - in development the HTML is made per request, and only `/` gets it;
 * - a build writes dist/index.html (home, with the preload) and dist/app.html
 *   (every other route, without). Hosting must serve app.html as the fallback
 *   for unknown paths; `npm run preview` already does.
 */
const LCP_START = '<!-- home-lcp -->';
const LCP_END = '<!-- /home-lcp -->';

function heroPreloadTag() {
  const manifest = JSON.parse(fs.readFileSync(path.resolve('src/generated/images.json'), 'utf8'));
  const info = manifest[HOME_HERO_IMAGE];
  if (!info) return `<link rel="preload" as="image" href="${HOME_HERO_IMAGE}" fetchpriority="high" />`;
  // Must match the srcset the hero's <picture> builds (src/utils/images.js), or the preload is wasted.
  const stem = HOME_HERO_IMAGE.replace(/^\/assets\/images\//, '').replace(/\.[^.]+$/, '');
  const srcset = info.widths.map((w) => `/assets/images/webp/${stem}-${w}.webp ${w}w`).join(', ');
  return `<link rel="preload" as="image" type="image/webp" imagesrcset="${srcset}" imagesizes="${HERO_SIZES}" fetchpriority="high" />`;
}

function homeLcpPreload() {
  let outDir = 'dist';
  const inject = (html) => html.replace('</title>', `</title>\n    ${LCP_START}${heroPreloadTag()}${LCP_END}`);
  const strip = (html) => html.replace(new RegExp(`\\s*${LCP_START}[\\s\\S]*?${LCP_END}`), '');

  return {
    name: 'depot-home-lcp-preload',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    transformIndexHtml(html, ctx) {
      if (ctx.server) {
        const pathname = (ctx.originalUrl ?? '/').split('?')[0];
        return pathname === '/' || pathname === '/index.html' ? inject(html) : html;
      }
      return inject(html);
    },
    closeBundle() {
      const index = path.join(outDir, 'index.html');
      if (fs.existsSync(index)) fs.writeFileSync(path.join(outDir, 'app.html'), strip(fs.readFileSync(index, 'utf8')));
    },
    configurePreviewServer(server) {
      // Page routes other than the home page get app.html (no hero preload).
      server.middlewares.use((req, res, next) => {
        const pathname = req.url.split('?')[0];
        const isPage = req.method === 'GET' && !path.extname(pathname) && !pathname.startsWith('/api');
        if (isPage && pathname !== '/') req.url = '/app.html';
        next();
      });
    },
  };
}

/**
 * Development only: API_DELAY_MS=1500 npm run dev makes every API response
 * that much slower, to see loading states and layout shifts the way a visitor
 * on a slow phone connection would.
 */
function slowApi() {
  const delay = Number(process.env.API_DELAY_MS) || 0;
  return {
    name: 'depot-slow-api',
    apply: 'serve',
    configureServer(server) {
      if (!delay) return;
      server.middlewares.use((req, res, next) => {
        if (!req.url.startsWith('/api')) return next();
        // Never let the browser answer from its cache, or the delay would only show once.
        const writeHead = res.writeHead.bind(res);
        res.writeHead = (status, ...rest) => {
          res.setHeader('Cache-Control', 'no-store');
          return writeHead(status, ...rest);
        };
        setTimeout(next, delay);
      });
    },
  };
}

/**
 * Adds a Content Security Policy to the built index.html: scripts only from
 * this site, styles and fonts from here, the map from Google,
 * API calls to this site or VITE_API_URL. Development is left alone because
 * Vite's hot reload injects inline scripts.
 */
function contentSecurityPolicy(env) {
  let apiOrigin = '';
  try {
    apiOrigin = new URL(env.VITE_API_URL).origin;
  } catch {
    // A relative URL such as /api is the same origin.
  }
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    `img-src 'self' data: blob: https:${apiOrigin ? ` ${apiOrigin}` : ''}`,
    `connect-src 'self'${apiOrigin ? ` ${apiOrigin}` : ''}`,
    'frame-src https://www.google.com',
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  return {
    name: 'depot-content-security-policy',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace(
        '<meta charset="utf-8" />',
        `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
      ),
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), homeLcpPreload(), slowApi(), contentSecurityPolicy(loadEnv(mode, process.cwd(), 'VITE_'))],
  server: {
    port: 3000,
    // In development every /api request is forwarded to the Express server,
    // so the frontend never needs to know the backend's origin.
    proxy: {
      '/api': { target: API, configure: quietProxy() },
      '/uploads': { target: API, configure: quietProxy() },
    },
  },
  // `npm run preview` serves the production build with the same API proxy.
  preview: {
    port: 4173,
    proxy: {
      '/api': { target: API, configure: quietProxy() },
      '/uploads': { target: API, configure: quietProxy() },
    },
  },
  build: {
    // Libraries change far less often than the app, so they get their own
    // file that browsers can keep cached across releases.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) return 'vendor';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    include: ['src/**/*.test.{js,jsx}'],
  },
}));
