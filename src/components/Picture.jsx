import { imageSet } from '../utils/images';

/**
 * An image that offers WebP copies in several widths when they exist, so the
 * browser downloads the smallest one that looks sharp at the size shown.
 * `sizes` says how wide the image is on screen, e.g. "(max-width: 860px) 100vw, 420px".
 * Falls back to a plain <img> for other images (external URLs, older uploads).
 *
 * The <picture> wrapper is `display: contents`, so existing CSS that targets
 * the <img> keeps working.
 */
export default function Picture({ src, sizes, width, height, loading = 'lazy', alt = '', ...imgProps }) {
  const set = imageSet(src);
  const img = (
    <img
      src={src}
      alt={alt}
      width={width ?? set?.width ?? undefined}
      height={height ?? set?.height ?? undefined}
      loading={loading}
      decoding="async"
      {...imgProps}
    />
  );
  if (!set) return img;
  return (
    <picture>
      <source type="image/webp" srcSet={set.srcSet} sizes={sizes} />
      {img}
    </picture>
  );
}
