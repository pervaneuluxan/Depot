import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { createToken, verifyToken } from '../src/auth.js';
import { openDatabase } from '../src/db/index.js';

// Tests run without ADMIN_PASSWORD, so the development password applies.
const PASSWORD = 'admin';
const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'depot-uploads-'));
after(() => fs.rmSync(uploadsDir, { recursive: true, force: true }));

let db;
let api;
let auth;

beforeEach(async () => {
  db = openDatabase(':memory:');
  api = request(createApp(db, { uploadsDir }));
  const res = await api.post('/api/admin/login').send({ password: PASSWORD }).expect(200);
  auth = { Authorization: `Bearer ${res.body.token}` };
});

const newProduct = {
  title: 'Oak Bench',
  excerpt: 'A long bench.',
  price: 340,
  stock: 4,
  materials: 'Solid oak',
  dimensions: '120 × 35 × 45 cm',
  categories: ['seating'],
};

const customer = {
  firstName: 'Test',
  lastName: 'Buyer',
  email: 'b@example.test',
  phone: '+994 50 000 00 00',
  country: 'AZ',
  postCode: 'AZ1000',
};

describe('sign-in', () => {
  test('rejects a wrong password and requests without a token', async () => {
    await api.post('/api/admin/login').send({ password: 'nope' }).expect(401);
    await api.get('/api/admin/summary').expect(401);
    await api.get('/api/admin/summary').set({ Authorization: 'Bearer forged.token' }).expect(401);
  });

  test('tokens expire', () => {
    const { token } = createToken(Date.now() - 13 * 60 * 60 * 1000);
    assert.equal(verifyToken(token), false);
    assert.equal(verifyToken(createToken().token), true);
  });
});

describe('products', () => {
  test('creates a product at the front of the shop with a unique slug', async () => {
    const res = await api.post('/api/admin/products').set(auth).send(newProduct).expect(201);
    assert.equal(res.body.slug, 'oak-bench');
    assert.equal(res.body.stock, 4);
    assert.deepEqual(
      res.body.categories.map((c) => c.slug),
      ['seating'],
    );

    const shop = await api.get('/api/posts?type=product&limit=1').expect(200);
    assert.equal(shop.body.data[0].id, res.body.id);

    const again = await api.post('/api/admin/products').set(auth).send(newProduct).expect(201);
    assert.equal(again.body.slug, 'oak-bench-2');
  });

  test('validates fields', async () => {
    const res = await api
      .post('/api/admin/products')
      .set(auth)
      .send({ title: '', price: -1, stock: 1.5, discount: 20, categories: ['nope'], featured: 'javascript:x' })
      .expect(422);
    for (const field of ['title', 'price', 'stock', 'discount_end_date', 'categories', 'featured']) {
      assert.ok(field in res.body.details, `missing error for ${field}`);
    }
  });

  test('updates price, discount and stock', async () => {
    const { body } = await api.post('/api/admin/products').set(auth).send(newProduct).expect(201);
    const res = await api
      .put(`/api/admin/products/${body.id}`)
      .set(auth)
      .send({
        ...newProduct,
        price: 400,
        stock: 0,
        discount: 10,
        discount_start_date: '2020-01-01',
        discount_end_date: '2099-12-31',
      })
      .expect(200);
    assert.equal(res.body.price, 400);
    assert.equal(res.body.discount_price, 360);
    assert.equal(res.body.stock, 0);
  });

  test('deletes unsold products but keeps ones in past orders', async () => {
    const { body } = await api.post('/api/admin/products').set(auth).send(newProduct).expect(201);
    await api
      .post('/api/orders')
      .send({ customer, items: [{ productId: body.id, qty: 1 }] })
      .expect(201);
    await api.delete(`/api/admin/products/${body.id}`).set(auth).expect(409);

    const other = await api.post('/api/admin/products').set(auth).send(newProduct).expect(201);
    await api.delete(`/api/admin/products/${other.body.id}`).set(auth).expect(204);
    await api.get(`/api/admin/products/${other.body.id}`).set(auth).expect(404);
  });
});

describe('orders', () => {
  test('lists orders and restocks when one is cancelled', async () => {
    const { body } = await api.post('/api/admin/products').set(auth).send(newProduct).expect(201);
    const order = await api
      .post('/api/orders')
      .send({ customer, items: [{ productId: body.id, qty: 3 }] })
      .expect(201);

    const list = await api.get('/api/admin/orders?status=new').set(auth).expect(200);
    assert.equal(list.body[0].id, order.body.id);
    assert.equal(list.body[0].items[0].qty, 3);
    assert.equal(list.body[0].customer.email, customer.email);

    await api.patch(`/api/admin/orders/${order.body.id}`).set(auth).send({ status: 'confirmed' }).expect(200);
    await api.patch(`/api/admin/orders/${order.body.id}`).set(auth).send({ status: 'cancelled' }).expect(200);
    const product = await api.get(`/api/admin/products/${body.id}`).set(auth).expect(200);
    assert.equal(product.body.stock, 4);

    await api.patch(`/api/admin/orders/${order.body.id}`).set(auth).send({ status: 'new' }).expect(409);
    await api.patch(`/api/admin/orders/${order.body.id}`).set(auth).send({ status: 'lost' }).expect(422);
  });
});

describe('messages and pages', () => {
  test('marks messages read, archives and deletes them', async () => {
    const { body } = await api
      .post('/api/contact')
      .send({
        name: 'Ann',
        email: 'ann@example.test',
        phone: '+994 55 000 00 00',
        message: 'Could you do 10% off the bench?',
      })
      .expect(201);

    let summary = await api.get('/api/admin/summary').set(auth).expect(200);
    assert.equal(summary.body.messages.unread, 1);

    await api.patch(`/api/admin/messages/${body.id}`).set(auth).send({ status: 'read' }).expect(200);
    summary = await api.get('/api/admin/summary').set(auth).expect(200);
    assert.equal(summary.body.messages.unread, 0);

    await api.patch(`/api/admin/messages/${body.id}`).set(auth).send({ status: 'archived' }).expect(200);
    assert.equal((await api.get('/api/admin/messages').set(auth)).body.length, 0);
    assert.equal((await api.get('/api/admin/messages?status=archived').set(auth)).body.length, 1);
    await api.delete(`/api/admin/messages/${body.id}`).set(auth).expect(204);
  });

  test('edits page content', async () => {
    const pages = await api.get('/api/admin/pages').set(auth).expect(200);
    assert.ok(pages.body.some((p) => p.slug === 'about'));
    await api.put('/api/admin/pages/about').set(auth).send({ title: 'About us', content: 'New text.' }).expect(200);
    const page = await api.get('/api/pages/about').expect(200);
    assert.equal(page.body.title, 'About us');
    assert.equal(page.body.content, 'New text.');
    await api.put('/api/admin/pages/nope').set(auth).send({ title: 'x' }).expect(404);
  });
});

describe('uploads', () => {
  test('photos are resized, stripped of metadata and given WebP copies', async () => {
    const photo = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#2f4fd8' } })
      .jpeg({ quality: 95 })
      .withMetadata({ exif: { IFD0: { Make: 'TestCam' } } })
      .toBuffer();
    const res = await api
      .post('/api/admin/uploads')
      .set(auth)
      .set('Content-Type', 'image/jpeg')
      .send(photo)
      .expect(201);

    assert.match(res.body.url, /^\/uploads\/[\w-]+_w1600\.jpg$/);
    assert.deepEqual([res.body.width, res.body.height], [1600, 800]);
    const stored = path.join(uploadsDir, path.basename(res.body.url));
    const meta = await sharp(stored).metadata();
    assert.equal(meta.width, 1600);
    assert.equal(meta.exif, undefined, 'camera metadata removed');
    for (const w of [480, 960, 1600]) {
      assert.ok(fs.existsSync(stored.replace('.jpg', `-${w}.webp`)), `missing ${w}px WebP`);
    }
    await api.get(res.body.url).expect(200).expect('X-Content-Type-Options', 'nosniff');
  });

  test('refuses anything that isn’t a readable image', async () => {
    const fakePng = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    await api.post('/api/admin/uploads').set(auth).set('Content-Type', 'image/png').send(fakePng).expect(415);
    await api
      .post('/api/admin/uploads')
      .set(auth)
      .set('Content-Type', 'image/png')
      .send(Buffer.from('<svg onload=alert(1)>'))
      .expect(415);
    await api.post('/api/admin/uploads').set('Content-Type', 'image/png').send(fakePng).expect(401);
  });
});
