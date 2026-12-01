// Optimises the site's photos (public/assets/images):
// - caps each image at 1600px on its longest side and re-encodes it
//   (progressive JPEG, or PNG for images with transparency), keeping the new
//   file only when it is smaller;
// - writes WebP copies 480, 960 and 1600px wide (never wider than the image)
//   to public/assets/images/webp/;
// - records each image's size and available widths in src/generated/images.json,
//   which the site uses to build responsive srcset attributes.
//
// Run it after adding or replacing photos:  npm run images
// Images already in the manifest with an unchanged file are skipped.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { optimiseImage, WEBP_WIDTHS } from '../src/services/images.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const imagesDir = path.join(root, 'public/assets/images');
const webpDir = path.join(imagesDir, 'webp');
const manifestPath = path.join(root, 'src/generated/images.json');

const readManifest = () => {
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch {
    return {};
  }
};

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

async function main() {
  const manifest = readManifest();
  const next = {};
  const files = fs.readdirSync(imagesDir).filter((f) => /\.(jpe?g|png)$/i.test(f));
  fs.mkdirSync(webpDir, { recursive: true });

  let before = 0;
  let after = 0;
  let webpBytes = 0;
  let done = 0;

  for (const file of files) {
    const key = `/assets/images/${file}`;
    const source = path.join(imagesDir, file);
    const stem = file.replace(/\.[^.]+$/, '');
    const size = fs.statSync(source).size;
    const known = manifest[key];
    const variantsExist = known?.widths.every((w) => fs.existsSync(path.join(webpDir, `${stem}-${w}.webp`)));

    if (known && known.bytes === size && variantsExist) {
      next[key] = known;
      before += size;
      after += size;
      continue;
    }

    const input = fs.readFileSync(source);
    const result = await optimiseImage(input, { maxSide: 1600 });
    // Keep the original bytes when re-encoding wouldn't make the file smaller.
    const master = result.master.length < input.length ? result.master : input;
    if (master !== input) fs.writeFileSync(source, master);

    for (const [width, buffer] of result.webp) {
      fs.writeFileSync(path.join(webpDir, `${stem}-${width}.webp`), buffer);
      webpBytes += buffer.length;
    }

    // When the original was kept, record its own (upright) dimensions.
    let { width, height } = result;
    if (master === input) {
      const meta = await sharp(input).metadata();
      const turned = (meta.orientation ?? 1) >= 5;
      [width, height] = turned ? [meta.height, meta.width] : [meta.width, meta.height];
    }
    next[key] = { w: width, h: height, widths: [...result.webp.keys()], bytes: master.length };
    before += input.length;
    after += master.length;
    done += 1;
    console.log(`${file}: ${kb(input.length)} → ${kb(master.length)}, WebP ${[...result.webp.keys()].join('/')}`);
  }

  // Drop WebP files whose source image is gone.
  const wanted = new Set(
    Object.entries(next).flatMap(([key, info]) =>
      info.widths.map((w) => `${path.basename(key).replace(/\.[^.]+$/, '')}-${w}.webp`),
    ),
  );
  for (const file of fs.readdirSync(webpDir)) if (!wanted.has(file)) fs.unlinkSync(path.join(webpDir, file));

  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(manifestPath, `${JSON.stringify(sorted, null, 2)}\n`);

  console.log(
    `\n${done} of ${files.length} images processed. Originals: ${kb(before)} → ${kb(after)}.` +
      (done ? ` New WebP files: ${kb(webpBytes)} (widths ${WEBP_WIDTHS.join(', ')}).` : ''),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
