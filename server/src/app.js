import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { adminRouter } from './routes/admin.js';
import { contentRouter } from './routes/content.js';
import { formsRouter } from './routes/forms.js';
import { siteRouter } from './routes/site.js';

export function createApp(db, { uploadsDir = config.uploadsDir } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  // The API only ever returns JSON and images, so it can lock everything else down.
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Cross-Origin-Opener-Policy': 'same-origin',
    });
    if (config.isProduction) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    next();
  });
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  app.use(
    '/uploads',
    express.static(uploadsDir, {
      fallthrough: false,
      maxAge: '30d',
      // Uploaded files are shown as images, never run as pages, even if opened directly.
      setHeaders: (res) => res.set('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox"),
    }),
  );

  // Browsers and CDNs may keep public content for a minute. Anything personal
  // or changing (cart lookups, single posts that count views, forms, admin)
  // is never stored.
  app.use('/api', (req, res, next) => {
    const publicContent = req.method === 'GET' && /^\/(posts|pages|menus|categories|translations)(\/|$)/.test(req.path);
    const countsView = /^\/posts\/[^/]+$/.test(req.path);
    res.set(
      'Cache-Control',
      publicContent && !countsView ? 'public, max-age=60, stale-while-revalidate=300' : 'no-store',
    );
    next();
  });

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api', contentRouter(db));
  app.use('/api', siteRouter(db));
  app.use('/api', formsRouter(db));
  app.use('/api', adminRouter(db, { uploadsDir }));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
