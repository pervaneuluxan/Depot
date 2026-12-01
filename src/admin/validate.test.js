import { expect, test } from 'vitest';
import { validatePage, validateProduct } from './validate';

const product = {
  title: 'Oak Bench',
  slug: '',
  excerpt: '',
  content: '',
  featured: '',
  price: '340',
  stock: '4',
  materials: '',
  dimensions: '',
  weight: '',
  discount: '0',
  discount_start_date: '',
  discount_end_date: '',
  categories: [],
};

test('a complete product passes', () => {
  expect(validateProduct(product)).toEqual({});
});

test('numbers, sale dates and slugs are checked before saving', () => {
  const errors = validateProduct({
    ...product,
    title: ' ',
    slug: 'oak/bench?',
    price: '-5',
    stock: '2.5',
    weight: 'heavy',
    discount: '20',
    discount_start_date: '2026-12-10',
    discount_end_date: '2026-12-01',
  });
  expect(errors).toEqual({
    title: 'is required',
    slug: 'can only use letters, numbers, spaces and hyphens',
    price: 'must be between 0 and 1000000',
    stock: 'must be a whole number',
    weight: 'must be a number',
    discount_end_date: 'must be on or after the start date',
  });
  expect(validateProduct({ ...product, discount: '15' })).toMatchObject({
    discount_start_date: 'is required for a sale',
    discount_end_date: 'is required for a sale',
  });
  expect(validateProduct({ ...product, discount: '95' })).toMatchObject({ discount: 'must be between 0 and 90' });
});

test('pages need a title and stay within limits', () => {
  expect(validatePage({ title: '', excerpt: '', content: '' })).toEqual({ title: 'is required' });
  expect(validatePage({ title: 'About', excerpt: 'x'.repeat(501), content: '' })).toEqual({
    excerpt: 'can be at most 500 characters',
  });
});
