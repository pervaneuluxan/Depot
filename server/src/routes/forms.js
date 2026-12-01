import { Router } from 'express';
import { HttpError } from '../errors.js';
import { rateLimit } from '../rateLimit.js';
import { createOrder } from '../services/orders.js';
import { CONTACT_RULES, checkForm, ORDER_RULES } from '../../../shared/formRules.js';

const MINUTE = 60 * 1000;

/** The trimmed values, or a 422 listing every problem (same rules as the website). */
function checked(input, rules) {
  const { values, errors } = checkForm(input, rules);
  if (Object.keys(errors).length > 0) throw new HttpError(422, 'Check the highlighted fields', errors);
  return values;
}

export function formsRouter(db) {
  const router = Router();
  const contactLimit = rateLimit({
    max: 5,
    windowMs: 10 * MINUTE,
    message: 'You’ve sent several messages in a short time. Try again in a few minutes, or call the showroom.',
  });
  const orderLimit = rateLimit({
    max: 20,
    windowMs: 10 * MINUTE,
    message: 'Too many orders from this connection. Try again in a few minutes.',
  });

  // POST /api/contact { name, email, phone, message }
  router.post('/contact', contactLimit, (req, res) => {
    const msg = checked(req.body, CONTACT_RULES);
    const { lastInsertRowid } = db
      .prepare('INSERT INTO contact_messages (name, email, phone, message) VALUES (?, ?, ?, ?)')
      .run(msg.name, msg.email, msg.phone, msg.message);
    res.status(201).json({ id: Number(lastInsertRowid) });
  });

  // POST /api/orders { customer: {...}, items: [{ productId, qty }] }
  router.post('/orders', orderLimit, (req, res) => {
    const customer = checked(req.body?.customer, ORDER_RULES);

    const items = req.body?.items;
    if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
      throw new HttpError(422, '"items" must be a non-empty list of { productId, qty }');
    }
    const seen = new Set();
    const cleanItems = items.map((item, i) => {
      const productId = Number(item?.productId);
      const qty = Number(item?.qty);
      if (!Number.isInteger(productId) || productId < 1 || !Number.isInteger(qty) || qty < 1 || qty > 999) {
        throw new HttpError(422, `items[${i}] needs a positive integer productId and qty (1–999)`);
      }
      if (seen.has(productId)) throw new HttpError(422, `Product ${productId} appears more than once`);
      seen.add(productId);
      return { productId, qty };
    });

    res.status(201).json(createOrder(db, customer, cleanItems));
  });

  return router;
}
