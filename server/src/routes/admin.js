import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Router } from 'express';
import { adminEnabled, createToken, isLocalRequest, loginLimiter, passwordMatches, requireAdmin } from '../auth.js';
import { config } from '../config.js';
import { HttpError } from '../errors.js';
import * as admin from '../services/admin.js';
import { optimiseImage } from '../services/images.js';
import { intParam } from '../validation.js';

// Checked against the file's first bytes, not just the Content-Type header.
const IMAGE_TYPES = {
  'image/jpeg': { ext: 'jpg', magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: 'png', magic: (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  'image/webp': {
    ext: 'webp',
    magic: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP',
  },
};

const idParam = (req) => intParam(req.params.id, { name: 'id' });

export function adminRouter(db, { uploadsDir }) {
  const router = Router();
  const limiter = loginLimiter();

  // POST /api/admin/login { password } → { token, expiresAt }
  router.post('/admin/login', (req, res) => {
    if (!adminEnabled()) throw new HttpError(503, 'The admin panel is turned off. Set ADMIN_PASSWORD to turn it on.');
    if (config.adminPasswordIsDefault && !isLocalRequest(req)) {
      throw new HttpError(
        403,
        'The built-in admin password only works on this computer. Set ADMIN_PASSWORD on the server.',
      );
    }
    const key = req.ip ?? 'unknown';
    limiter.check(key);
    if (!passwordMatches(req.body?.password)) {
      limiter.fail(key);
      throw new HttpError(401, 'That password isn’t right.');
    }
    limiter.reset(key);
    res.json(createToken());
  });

  router.use('/admin', requireAdmin);

  router.get('/admin/session', (req, res) => res.json({ ok: true }));
  router.get('/admin/summary', (req, res) => res.json(admin.getSummary(db)));

  // Products
  router.get('/admin/products', (req, res) => res.json(admin.listAdminProducts(db)));
  router.get('/admin/products/:id', (req, res) => res.json(admin.getAdminProduct(db, idParam(req))));
  router.post('/admin/products', (req, res) => res.status(201).json(admin.createProduct(db, req.body ?? {})));
  router.put('/admin/products/:id', (req, res) => res.json(admin.updateProduct(db, idParam(req), req.body ?? {})));
  router.delete('/admin/products/:id', (req, res) => {
    admin.deleteProduct(db, idParam(req));
    res.status(204).end();
  });

  // Orders
  router.get('/admin/orders', (req, res) => {
    const { status } = req.query;
    if (status && !admin.ORDER_STATUSES.includes(status)) {
      throw new HttpError(400, `"status" must be one of: ${admin.ORDER_STATUSES.join(', ')}`);
    }
    res.json(admin.listOrders(db, { status }));
  });
  router.patch('/admin/orders/:id', (req, res) => res.json(admin.setOrderStatus(db, idParam(req), req.body?.status)));

  // Messages from the contact form
  router.get('/admin/messages', (req, res) => {
    const { status } = req.query;
    if (status && !admin.MESSAGE_STATUSES.includes(status)) {
      throw new HttpError(400, `"status" must be one of: ${admin.MESSAGE_STATUSES.join(', ')}`);
    }
    res.json(admin.listMessages(db, { status }));
  });
  router.patch('/admin/messages/:id', (req, res) =>
    res.json(admin.setMessageStatus(db, idParam(req), req.body?.status)),
  );
  router.delete('/admin/messages/:id', (req, res) => {
    admin.deleteMessage(db, idParam(req));
    res.status(204).end();
  });

  // Pages
  router.get('/admin/pages', (req, res) => res.json(admin.listPages(db)));
  router.put('/admin/pages/:slug', (req, res) => res.json(admin.updatePage(db, req.params.slug, req.body ?? {})));

  // POST /api/admin/uploads — raw image body (JPEG, PNG or WebP, up to 15 MB) → { url, width, height }
  // The photo is turned upright, stripped of metadata (camera, GPS), capped at
  // 1600px, re-encoded, and saved with WebP copies at 480/960/1600px. The width
  // goes in the file name (abc_w1125.jpg) so the site knows which copies exist.
  router.post('/admin/uploads', express.raw({ type: Object.keys(IMAGE_TYPES), limit: '15mb' }), async (req, res) => {
    const type = IMAGE_TYPES[req.get('content-type')?.split(';')[0].trim()];
    if (!type || !Buffer.isBuffer(req.body) || req.body.length === 0 || !type.magic(req.body)) {
      throw new HttpError(415, 'Upload a JPEG, PNG or WebP image.');
    }

    let image;
    try {
      image = await optimiseImage(req.body, { maxSide: 1600 });
    } catch {
      throw new HttpError(415, 'This image couldn’t be read. Try saving it again as a JPEG or PNG.');
    }

    fs.mkdirSync(uploadsDir, { recursive: true });
    const stem = `${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}_w${image.width}`;
    fs.writeFileSync(path.join(uploadsDir, `${stem}.${image.format}`), image.master);
    for (const [width, buffer] of image.webp) fs.writeFileSync(path.join(uploadsDir, `${stem}-${width}.webp`), buffer);

    res.status(201).json({ url: `/uploads/${stem}.${image.format}`, width: image.width, height: image.height });
  });

  return router;
}
