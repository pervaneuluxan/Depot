// Checks for the admin forms, run before anything is sent. They mirror the
// API's own checks (server/src/services/admin.js), so mistakes show up at once
// instead of after a round trip. Messages are short fragments; the form puts
// the field's label in front ("Price must be a number…").

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_RE = /^[\p{L}\p{N}\s-]+$/u;

const tooLong = (value, max) => (String(value ?? '').trim().length > max ? `can be at most ${max} characters` : '');

function numberError(raw, { min = 0, max, integer = false, required = true }) {
  const text = String(raw ?? '').trim();
  if (text === '') return required ? 'is required' : '';
  const number = Number(text);
  if (!Number.isFinite(number)) return `must be ${integer ? 'a whole number' : 'a number'}`;
  if (integer && !Number.isInteger(number)) return 'must be a whole number';
  if (number < min || number > max) return `must be between ${min} and ${max}`;
  return '';
}

const compact = (errors) => Object.fromEntries(Object.entries(errors).filter(([, message]) => message));

export function validateProduct(values) {
  const discount = Number(values.discount) || 0;
  const start = values.discount_start_date;
  const end = values.discount_end_date;

  return compact({
    title: !values.title.trim() ? 'is required' : tooLong(values.title, 160),
    slug:
      values.slug.trim() && !SLUG_RE.test(values.slug.trim())
        ? 'can only use letters, numbers, spaces and hyphens'
        : tooLong(values.slug, 160),
    excerpt: tooLong(values.excerpt, 500),
    content: tooLong(values.content, 20000),
    materials: tooLong(values.materials, 200),
    dimensions: tooLong(values.dimensions, 200),
    price: numberError(values.price, { max: 1_000_000 }),
    stock: numberError(values.stock, { max: 100_000, integer: true }),
    weight: numberError(values.weight, { max: 10_000, required: false }),
    discount: numberError(values.discount === '' ? '0' : values.discount, { max: 90, integer: true }),
    discount_start_date:
      discount > 0 && !start ? 'is required for a sale' : start && !DATE_RE.test(start) ? 'must be a date' : '',
    discount_end_date:
      discount > 0 && !end
        ? 'is required for a sale'
        : end && !DATE_RE.test(end)
          ? 'must be a date'
          : start && end && end < start
            ? 'must be on or after the start date'
            : '',
  });
}

export function validatePage(values) {
  return compact({
    title: !values.title.trim() ? 'is required' : tooLong(values.title, 160),
    excerpt: tooLong(values.excerpt, 500),
    content: tooLong(values.content, 20000),
  });
}
