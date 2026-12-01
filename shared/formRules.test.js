import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkField, checkForm, CONTACT_RULES, ORDER_RULES } from './formRules.js';

test('phone numbers need 7 to 15 digits and only phone punctuation', () => {
  for (const ok of ['+994 50 123 45 67', '(012) 345-67-89', '0501234567'])
    assert.equal(checkField(ok, ORDER_RULES.phone), '', ok);
  for (const bad of ['123', '+994 50 abc 45 67', '1234567890123456', 'call me']) {
    assert.match(checkField(bad, ORDER_RULES.phone), /7 to 15 digits/, bad);
  }
});

test('names allow letters from any language but not digits or symbols', () => {
  for (const ok of ['Pərvanə', "O'Brien", 'Jean-Luc', 'Ana María'])
    assert.equal(checkField(ok, ORDER_RULES.firstName), '', ok);
  for (const bad of ['R2D2', '<script>', '-Ann'])
    assert.match(checkField(bad, ORDER_RULES.firstName), /only use letters/, bad);
});

test('postcodes, emails and message length', () => {
  assert.equal(checkField('AZ1000', ORDER_RULES.postCode), '');
  assert.equal(checkField('SW1A 1AA', ORDER_RULES.postCode), '');
  assert.match(checkField('A', ORDER_RULES.postCode), /postcode like/);
  assert.match(checkField('name@example', CONTACT_RULES.email), /like name@example.com/);
  assert.match(checkField('Hi', CONTACT_RULES.message), /at least 10 characters \(2 so far\)/);
  assert.equal(checkField('', ORDER_RULES.company), '', 'company is optional');
});

test('checkForm trims values and lists every problem', () => {
  const { values, errors } = checkForm(
    { name: '  Ann  ', email: 'x', phone: '', message: 'Long enough message' },
    CONTACT_RULES,
  );
  assert.equal(values.name, 'Ann');
  assert.deepEqual(Object.keys(errors).sort(), ['email', 'phone']);
  assert.equal(errors.phone, 'Enter your phone number.');
});
