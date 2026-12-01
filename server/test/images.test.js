import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { optimiseImage } from '../src/services/images.js';

test('small images are never enlarged and keep transparency as PNG', async () => {
  const logo = await sharp({
    create: { width: 300, height: 90, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .png()
    .toBuffer();
  const result = await optimiseImage(logo);
  assert.equal(result.format, 'png');
  assert.equal(result.width, 300);
  assert.deepEqual([...result.webp.keys()], [300]);
});

test('sideways phone photos are turned upright', async () => {
  // Stored 1200x800, with EXIF orientation 6 (rotate 90°): it should come out 800x1200.
  const photo = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#888' } })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const result = await optimiseImage(photo);
  assert.deepEqual([result.width, result.height], [800, 1200]);
  assert.deepEqual([...result.webp.keys()], [480, 800]);
});
