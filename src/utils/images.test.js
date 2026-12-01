import { expect, test } from 'vitest';
import { imageSet } from './images';

test('site photos list their WebP copies and real size', () => {
  const set = imageSet('/assets/images/index_product5.jpg');
  expect(set).toEqual({
    srcSet:
      '/assets/images/webp/index_product5-480.webp 480w, /assets/images/webp/index_product5-960.webp 960w, /assets/images/webp/index_product5-1125.webp 1125w',
    width: 1125,
    height: 1125,
  });
});

test('uploads take their widths from the file name', () => {
  expect(imageSet('/uploads/mabc-1f2e_w800.jpg').srcSet).toBe(
    '/uploads/mabc-1f2e_w800-480.webp 480w, /uploads/mabc-1f2e_w800-800.webp 800w',
  );
});

test('other images have no copies', () => {
  expect(imageSet('/uploads/old-upload.jpg')).toBeNull();
  expect(imageSet('https://example.com/a.jpg')).toBeNull();
  expect(imageSet(null)).toBeNull();
});
