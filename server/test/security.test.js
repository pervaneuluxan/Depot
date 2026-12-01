import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db/index.js';

let api;

beforeEach(() => {
  api = request(createApp(openDatabase(':memory:')));
});

const message = { name: 'A', email: 'a@example.test', phone: '+994 55 000 00 00', message: 'Hello, a question about the bench.' };

describe('headers', () => {
  test('every response carries security headers', async () => {
    const res = await api.get('/api/health').expect(200);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'DENY');
    assert.equal(res.headers['referrer-policy'], 'no-referrer');
    assert.match(res.headers['content-security-policy'], /default-src 'none'/);
    assert.equal(res.headers['x-powered-by'], undefined);
  });

  test('public content may be cached briefly; personal data never', async () => {
    const list = await api.get('/api/posts?type=product').expect(200);
    assert.match(list.headers['cache-control'], /public, max-age=60/);
    const post = await api.get('/api/posts/round-cafe-table').expect(200);
    assert.equal(post.headers['cache-control'], 'no-store');
    const cart = await api.get('/api/products?ids=1').expect(200);
    assert.equal(cart.headers['cache-control'], 'no-store');
    const admin = await api.post('/api/admin/login').send({ password: 'x' });
    assert.equal(admin.headers['cache-control'], 'no-store');
  });
});

describe('abuse limits', () => {
  test('the contact form allows five messages per address in ten minutes', async () => {
    for (let i = 0; i < 5; i += 1) await api.post('/api/contact').send(message).expect(201);
    const res = await api.post('/api/contact').send(message).expect(429);
    assert.ok(Number(res.headers['retry-after']) > 0);
  });

  test('emails that would alter a mailto: link are refused', async () => {
    for (const email of ['a@b.c?cc=x@evil.test', 'a@b.c&bcc=x', 'a<b>@c.d', 'a@b.c#x']) {
      const res = await api.post('/api/contact').send({ ...message, email }).expect(422);
      assert.ok('email' in res.body.details, email);
    }
  });
});

describe('built-in admin password', () => {
  test('is refused when the request came through a proxy', async () => {
    await api.post('/api/admin/login').set('X-Forwarded-For', '203.0.113.7').send({ password: 'admin' }).expect(403);
    await api.post('/api/admin/login').send({ password: 'admin' }).expect(200);
  });
});
