import { HttpError, notFound } from '../errors.js';
import { slugify } from '../slug.js';
import { validateFields } from '../validation.js';
import { getProductsByIds } from './posts.js';

export const ORDER_STATUSES = ['new', 'confirmed', 'shipped', 'completed', 'cancelled'];
export const MESSAGE_STATUSES = ['new', 'read', 'archived'];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IMAGE_RE = /^(\/[\w\-./]+|https?:\/\/\S+)$/;

// ---------- overview ----------

export function getSummary(db) {
  const products = db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CAST(json_extract(metas, '$.stock') AS INTEGER) <= 0) AS soldOut,
              SUM(CAST(json_extract(metas, '$.stock') AS INTEGER) BETWEEN 1 AND 2) AS lowStock
         FROM posts WHERE type = 'product'`
    )
    .get();
  const orders = db
    .prepare(
      `SELECT SUM(status = 'new') AS awaiting,
              COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total END), 0) AS revenue
         FROM orders`
    )
    .get();
  const { unread } = db.prepare("SELECT COUNT(*) AS unread FROM contact_messages WHERE status = 'new'").get();

  return {
    products: { total: products.total, soldOut: products.soldOut ?? 0, lowStock: products.lowStock ?? 0 },
    orders: { total: orders.total, awaiting: orders.awaiting ?? 0, revenue: Math.round(orders.revenue * 100) / 100 },
    messages: { unread },
    recentOrders: listOrders(db, { limit: 5 }),
    recentMessages: listMessages(db, { status: 'new', limit: 5 }),
  };
}

// ---------- products ----------

function numberField(value, name, { min = 0, max = 1_000_000, integer = false, required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) return { error: 'is required' };
    return { value: null };
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max || (integer && !Number.isInteger(number))) {
    return { error: `must be ${integer ? 'a whole number' : 'a number'} between ${min} and ${max}` };
  }
  return { value: number };
}

/** Like validateFields, but adds problems to `errors` so they're reported with the rest. */
function collectFields(errors, body, rules) {
  try {
    return validateFields(body, rules);
  } catch (error) {
    if (!error.details) throw error;
    Object.assign(errors, error.details);
    const values = {};
    for (const field of Object.keys(rules)) values[field] = typeof body[field] === 'string' ? body[field].trim() : '';
    return values;
  }
}

/** Validates a product form and returns { post, metas, categories }, or throws 422. */
function parseProduct(db, body) {
  const errors = {};
  const text = collectFields(errors, body, {
    title: { required: true, max: 160 },
    slug: { max: 160 },
    excerpt: { max: 500 },
    content: { max: 20000 },
    featured: { max: 500 },
    materials: { max: 200 },
    dimensions: { max: 200 },
  });

  const slug = slugify(text.slug || text.title);
  if (!slug && (text.slug || text.title)) errors.slug = 'needs at least one letter or number';
  if (text.featured && !IMAGE_RE.test(text.featured)) errors.featured = 'must be an uploaded image or a full URL';

  const numbers = {
    price: numberField(body.price, 'price'),
    stock: numberField(body.stock, 'stock', { integer: true, max: 100000 }),
    discount: numberField(body.discount ?? 0, 'discount', { max: 90, integer: true }),
    weight: numberField(body.weight, 'weight', { max: 10000, required: false }),
  };
  for (const [field, result] of Object.entries(numbers)) if (result.error) errors[field] = result.error;

  const discount = numbers.discount.value ?? 0;
  const start = body.discount_start_date || null;
  const end = body.discount_end_date || null;
  if (start && !DATE_RE.test(start)) errors.discount_start_date = 'must be a date (YYYY-MM-DD)';
  if (end && !DATE_RE.test(end)) errors.discount_end_date = 'must be a date (YYYY-MM-DD)';
  if (discount > 0 && (!start || !end)) {
    if (!start) errors.discount_start_date = 'is required for a sale';
    if (!end) errors.discount_end_date = 'is required for a sale';
  }
  if (start && end && start > end) errors.discount_end_date = 'must be on or after the start date';

  const categories = Array.isArray(body.categories) ? [...new Set(body.categories.map(String))] : [];
  const known = new Set(
    db.prepare("SELECT slug FROM categories WHERE type = 'product'").all().map((c) => c.slug)
  );
  if (categories.some((c) => !known.has(c))) errors.categories = 'contains an unknown category';

  if (Object.keys(errors).length > 0) throw new HttpError(422, 'Check the highlighted fields', errors);

  return {
    post: {
      slug,
      title: text.title,
      excerpt: text.excerpt,
      content: text.content,
      featured: text.featured || null,
    },
    metas: {
      price: numbers.price.value,
      stock: numbers.stock.value,
      weight: numbers.weight.value,
      materials: text.materials,
      dimensions: text.dimensions,
      discount,
      discount_start_date: discount > 0 ? start : null,
      discount_end_date: discount > 0 ? end : null,
    },
    categories,
    slugGiven: Boolean(text.slug),
  };
}

function uniqueSlug(db, base, exceptId = 0) {
  const taken = db.prepare('SELECT 1 FROM posts WHERE slug = ? AND id <> ?');
  let slug = base;
  for (let n = 2; taken.get(slug, exceptId); n += 1) slug = `${base}-${n}`;
  return slug;
}

function setCategories(db, postId, slugs) {
  db.prepare('DELETE FROM post_categories WHERE post_id = ?').run(postId);
  const link = db.prepare(`
    INSERT INTO post_categories (post_id, category_id)
    SELECT ?, id FROM categories WHERE type = 'product' AND slug = ?
  `);
  for (const slug of slugs) link.run(postId, slug);
}

export function listAdminProducts(db) {
  const ids = db
    .prepare("SELECT id FROM posts WHERE type = 'product' ORDER BY position, id")
    .all()
    .map((r) => r.id);
  const byId = new Map(getProductsByIds(db, ids).map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id));
}

export function getAdminProduct(db, id) {
  const [product] = getProductsByIds(db, [id]);
  if (!product) throw notFound('Product');
  return product;
}

export function createProduct(db, body) {
  const { post, metas, categories, slugGiven } = parseProduct(db, body);

  return db.transaction(() => {
    if (slugGiven && db.prepare('SELECT 1 FROM posts WHERE slug = ?').get(post.slug)) {
      throw new HttpError(409, 'Another item already uses this web address', { slug: 'is already taken' });
    }
    const slug = slugGiven ? post.slug : uniqueSlug(db, post.slug);
    // New pieces go to the front of the shop.
    const { first } = db.prepare("SELECT COALESCE(MIN(position), 0) AS first FROM posts WHERE type = 'product'").get();
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO posts (type, slug, title, excerpt, content, featured, metas, position)
         VALUES ('product', @slug, @title, @excerpt, @content, @featured, @metas, @position)`
      )
      .run({ ...post, slug, metas: JSON.stringify({ ...metas, images: [] }), position: first - 1 });
    setCategories(db, lastInsertRowid, categories);
    return getAdminProduct(db, Number(lastInsertRowid));
  })();
}

export function updateProduct(db, id, body) {
  const existing = db.prepare("SELECT metas FROM posts WHERE id = ? AND type = 'product'").get(id);
  if (!existing) throw notFound('Product');
  const { post, metas, categories } = parseProduct(db, body);

  return db.transaction(() => {
    if (db.prepare('SELECT 1 FROM posts WHERE slug = ? AND id <> ?').get(post.slug, id)) {
      throw new HttpError(409, 'Another item already uses this web address', { slug: 'is already taken' });
    }
    db.prepare(
      `UPDATE posts SET slug = @slug, title = @title, excerpt = @excerpt, content = @content,
              featured = @featured, metas = @metas WHERE id = @id`
    ).run({ ...post, id, metas: JSON.stringify({ ...JSON.parse(existing.metas), ...metas }) });
    setCategories(db, id, categories);
    return getAdminProduct(db, id);
  })();
}

export function deleteProduct(db, id) {
  const product = db.prepare("SELECT id FROM posts WHERE id = ? AND type = 'product'").get(id);
  if (!product) throw notFound('Product');
  if (db.prepare('SELECT 1 FROM order_items WHERE product_id = ?').get(id)) {
    throw new HttpError(409, 'This piece is part of past orders, so it can’t be deleted. Set its stock to 0 to take it off sale.');
  }
  db.prepare('DELETE FROM posts WHERE id = ?').run(id);
}

// ---------- orders ----------

function toOrder(row, items) {
  return {
    id: row.id,
    status: row.status,
    total: row.total,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    customer: {
      firstName: row.first_name,
      lastName: row.last_name,
      email: row.email,
      phone: row.phone,
      company: row.company,
      country: row.country,
      postCode: row.post_code,
    },
    items,
  };
}

export function listOrders(db, { status, limit = 200 } = {}) {
  const rows = status
    ? db.prepare('SELECT * FROM orders WHERE status = ? ORDER BY id DESC LIMIT ?').all(status, limit)
    : db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT ?').all(limit);
  if (rows.length === 0) return [];

  const items = db
    .prepare(
      `SELECT oi.order_id, oi.product_id, oi.title, oi.unit_price, oi.qty, oi.line_total, p.slug
         FROM order_items oi LEFT JOIN posts p ON p.id = oi.product_id
        WHERE oi.order_id IN (SELECT value FROM json_each(?))`
    )
    .all(JSON.stringify(rows.map((r) => r.id)));
  const byOrder = new Map(rows.map((r) => [r.id, []]));
  for (const { order_id, product_id, unit_price, line_total, ...item } of items) {
    byOrder.get(order_id).push({ productId: product_id, unitPrice: unit_price, lineTotal: line_total, ...item });
  }
  return rows.map((row) => toOrder(row, byOrder.get(row.id)));
}

/**
 * Moves an order to a new status. Cancelling puts the pieces back in stock,
 * and a cancelled order stays cancelled.
 */
export function setOrderStatus(db, id, status) {
  if (!ORDER_STATUSES.includes(status)) {
    throw new HttpError(422, `"status" must be one of: ${ORDER_STATUSES.join(', ')}`);
  }
  return db.transaction(() => {
    const order = db.prepare('SELECT id, status FROM orders WHERE id = ?').get(id);
    if (!order) throw notFound('Order');
    if (order.status === status) return listOrderById(db, id);
    if (order.status === 'cancelled') throw new HttpError(409, 'This order was cancelled and can’t be reopened.');

    if (status === 'cancelled') {
      const restock = db.prepare(`
        UPDATE posts SET metas = json_set(metas, '$.stock', CAST(json_extract(metas, '$.stock') AS INTEGER) + ?)
         WHERE id = ? AND type = 'product'
      `);
      for (const { product_id, qty } of db.prepare('SELECT product_id, qty FROM order_items WHERE order_id = ?').all(id)) {
        restock.run(qty, product_id);
      }
    }
    db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
    return listOrderById(db, id);
  })();
}

function listOrderById(db, id) {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  const items = db
    .prepare(
      `SELECT oi.product_id, oi.title, oi.unit_price, oi.qty, oi.line_total, p.slug
         FROM order_items oi LEFT JOIN posts p ON p.id = oi.product_id WHERE oi.order_id = ?`
    )
    .all(id)
    .map(({ product_id, unit_price, line_total, ...item }) => ({
      productId: product_id,
      unitPrice: unit_price,
      lineTotal: line_total,
      ...item,
    }));
  return toOrder(row, items);
}

// ---------- messages ----------

const toMessage = ({ created_at, ...row }) => ({ ...row, createdAt: created_at });

export function listMessages(db, { status, limit = 500 } = {}) {
  const rows = status
    ? db.prepare('SELECT * FROM contact_messages WHERE status = ? ORDER BY id DESC LIMIT ?').all(status, limit)
    : db.prepare("SELECT * FROM contact_messages WHERE status <> 'archived' ORDER BY id DESC LIMIT ?").all(limit);
  return rows.map(toMessage);
}

export function setMessageStatus(db, id, status) {
  if (!MESSAGE_STATUSES.includes(status)) {
    throw new HttpError(422, `"status" must be one of: ${MESSAGE_STATUSES.join(', ')}`);
  }
  const { changes } = db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, id);
  if (changes === 0) throw notFound('Message');
  return toMessage(db.prepare('SELECT * FROM contact_messages WHERE id = ?').get(id));
}

export function deleteMessage(db, id) {
  const { changes } = db.prepare('DELETE FROM contact_messages WHERE id = ?').run(id);
  if (changes === 0) throw notFound('Message');
}

// ---------- pages ----------

const toPage = (row) => ({
  id: row.id,
  slug: row.slug,
  title: row.title,
  excerpt: row.excerpt,
  content: row.content,
  featured: row.featured,
});

export function listPages(db) {
  return db.prepare("SELECT * FROM posts WHERE type = 'page' ORDER BY position, id").all().map(toPage);
}

export function updatePage(db, slug, body) {
  const values = validateFields(body, {
    title: { required: true, max: 160 },
    excerpt: { max: 500 },
    content: { max: 20000 },
    featured: { max: 500 },
  });
  if (values.featured && !IMAGE_RE.test(values.featured)) {
    throw new HttpError(422, 'Check the highlighted fields', { featured: 'must be an uploaded image or a full URL' });
  }
  const { changes } = db
    .prepare(
      `UPDATE posts SET title = @title, excerpt = @excerpt, content = @content, featured = @featured
        WHERE slug = @slug AND type = 'page'`
    )
    .run({ ...values, featured: values.featured || null, slug });
  if (changes === 0) throw notFound('Page');
  return toPage(db.prepare("SELECT * FROM posts WHERE slug = ? AND type = 'page'").get(slug));
}
