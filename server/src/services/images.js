import sharp from 'sharp';

/** Widths of the WebP copies made for every image (never wider than the image itself). */
export const WEBP_WIDTHS = [480, 960, 1600];

// Refuse images that would decode to more than ~40 megapixels, whatever their
// file size (a small, highly compressed file can expand to gigabytes).
const MAX_PIXELS = 40_000_000;

const widthsFor = (width) => [...new Set([...WEBP_WIDTHS.filter((w) => w < width), Math.min(width, 1600)])];

/**
 * Re-encodes an image for the web: turned upright from its EXIF orientation,
 * metadata (camera, GPS) removed, longest side capped at `maxSide`, saved as a
 * progressive JPEG, or as PNG when it has transparency. Also makes WebP copies
 * at the standard widths.
 *
 * Returns { master, format: 'jpg' | 'png', width, height, webp: Map<width, Buffer> }.
 */
export async function optimiseImage(input, { maxSide = 1600 } = {}) {
  const base = sharp(input, { limitInputPixels: MAX_PIXELS, failOn: 'error' }).rotate();
  const resized = base.clone().resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true });

  const { isOpaque } = await resized.clone().stats();
  const format = isOpaque ? 'jpg' : 'png';
  const { data: master, info } = await (
    isOpaque
      ? resized.clone().jpeg({ quality: 78, mozjpeg: true, progressive: true })
      : resized.clone().png({ compressionLevel: 9, palette: true, quality: 90, effort: 8 })
  ).toBuffer({ resolveWithObject: true });

  const webp = new Map();
  for (const width of widthsFor(info.width)) {
    const buffer = await base
      .clone()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 74, alphaQuality: 90, effort: 5 })
      .toBuffer();
    webp.set(width, buffer);
  }

  return { master, format, width: info.width, height: info.height, webp };
}
