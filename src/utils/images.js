// Finds the WebP copies made for an image, so pages can offer the browser a
// right-sized, smaller file. Two kinds of image have them:
// - the site's photos in /assets/images, listed in generated/images.json by
//   `npm run images`;
// - admin uploads, whose file name carries the original width
//   (/uploads/abc_w1125.jpg has /uploads/abc_w1125-480.webp, -960.webp, -1125.webp).
import manifest from '../generated/images.json';

const WEBP_WIDTHS = [480, 960, 1600];
const UPLOAD_RE = /^(\/uploads\/[\w-]+_w(\d+))\.(jpg|png)$/;

const srcSet = (base, widths) => widths.map((w) => `${base}-${w}.webp ${w}w`).join(', ');

/** { srcSet, width, height } for an image with WebP copies, or null. */
export function imageSet(src) {
  if (typeof src !== 'string') return null;

  const known = manifest[src];
  if (known) {
    const stem = src.replace(/^\/assets\/images\//, '').replace(/\.[^.]+$/, '');
    return { srcSet: srcSet(`/assets/images/webp/${stem}`, known.widths), width: known.w, height: known.h };
  }

  const upload = UPLOAD_RE.exec(src);
  if (upload) {
    const width = Number(upload[2]);
    const widths = [...new Set([...WEBP_WIDTHS.filter((w) => w < width), Math.min(width, 1600)])];
    return { srcSet: srcSet(upload[1], widths), width: null, height: null };
  }
  return null;
}
