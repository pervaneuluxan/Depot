// Validation rules for the public forms (contact and checkout). The website
// imports this file to check fields as people type, and the API imports the
// same file to check what it receives, so the two can never disagree.
//
// A field's rules: { label, required, min, max, email, phone, postcode, personName }.
// `label` is the name used inside messages, in lower case ("first name").

// No spaces, and none of the characters that would change a mailto: link
// (?, &, #, %, /) or break out of HTML (<, >, quotes).
export const EMAIL_RE = /^[^\s@?&#%/<>"'`]+@[^\s@?&#%/<>"'`]+\.[^\s@?&#%/<>"'`]{2,}$/;
// Digits with the usual separators: +994 (50) 123-45-67
const PHONE_CHARS_RE = /^\+?[\d\s().-]+$/;
// Letters from any language, plus spaces, hyphens, apostrophes and full stops.
const PERSON_NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}' .-]*$/u;
// Letters and digits with optional spaces or hyphens: AZ1000, AZ 1000, 10115, SW1A 1AA
const POSTCODE_RE = /^[A-Za-z0-9][A-Za-z0-9 -]{1,8}[A-Za-z0-9]$/;

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/** The first problem with `raw` under `rule`, as a sentence, or '' when it's fine. */
export function checkField(raw, rule) {
  const value = typeof raw === 'string' ? raw.trim() : raw == null ? '' : String(raw).trim();
  const label = rule.label ?? 'this field';

  if (value === '') return rule.required ? `Enter your ${label}.` : '';
  if (rule.min && value.length < rule.min) {
    return `${capitalise(label)} needs at least ${rule.min} characters (${value.length} so far).`;
  }
  if (rule.max && value.length > rule.max) {
    return `${capitalise(label)} can be at most ${rule.max} characters (${value.length} now).`;
  }
  if (rule.email && !EMAIL_RE.test(value)) return 'Enter an email address like name@example.com.';
  if (rule.phone) {
    const digits = value.replace(/\D/g, '').length;
    if (!PHONE_CHARS_RE.test(value) || digits < 7 || digits > 15) {
      return 'Enter a phone number with 7 to 15 digits, like +994 50 123 45 67.';
    }
  }
  if (rule.personName && !PERSON_NAME_RE.test(value)) {
    return `${capitalise(label)} can only use letters, spaces, hyphens and apostrophes.`;
  }
  if (rule.postcode && !POSTCODE_RE.test(value)) return 'Enter a postcode like AZ1000.';
  return '';
}

/** Checks every field; returns { values (trimmed), errors } where errors only lists problems. */
export function checkForm(input, schema) {
  const source = input && typeof input === 'object' ? input : {};
  const values = {};
  const errors = {};
  for (const [field, rule] of Object.entries(schema)) {
    const raw = source[field];
    values[field] = typeof raw === 'string' ? raw.trim() : raw == null ? '' : String(raw).trim();
    const error = checkField(raw, rule);
    if (error) errors[field] = error;
  }
  return { values, errors };
}

export const CONTACT_RULES = {
  name: { label: 'name', required: true, max: 120 },
  email: { label: 'email address', required: true, max: 200, email: true },
  phone: { label: 'phone number', required: true, max: 40, phone: true },
  message: { label: 'message', required: true, min: 10, max: 5000 },
};

export const ORDER_RULES = {
  firstName: { label: 'first name', required: true, max: 80, personName: true },
  lastName: { label: 'last name', required: true, max: 80, personName: true },
  email: { label: 'email address', required: true, max: 200, email: true },
  phone: { label: 'phone number', required: true, max: 40, phone: true },
  country: { label: 'country', required: true, max: 80, personName: true },
  postCode: { label: 'postcode', required: true, max: 20, postcode: true },
  company: { label: 'company name', max: 120 },
};
