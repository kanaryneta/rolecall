// Renders scripts/app-icon.svg into every app icon size:
//   node scripts/make-icons.mjs
// iPhone home screen: src/app/apple-icon.png (180). Install / Android:
// public/icon-192.png, public/icon-512.png. Browser tab: src/app/favicon.ico,
// drawn from app-icon-small.svg (thicker lines that stay sharp at 16 pixels).
// After running it, bump ICON_VERSION in src/app/manifest.ts.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const large = await readFile(new URL("./app-icon.svg", import.meta.url));
const small = await readFile(new URL("./app-icon-small.svg", import.meta.url));
const png = (size, { alpha = false } = {}) => {
  const svg = size <= 48 ? small : large;
  const image = sharp(svg, { density: 72 * (size / 100) * 2 })
    .resize(size, size)
    .flatten({ background: "#eef4f2" }); // iOS shows transparency as black
  // Next.js only reads .ico files whose PNGs are RGBA (fully opaque here).
  return (alpha ? image.ensureAlpha() : image).png().toBuffer();
};

const root = new URL("../", import.meta.url);
await writeFile(new URL("src/app/apple-icon.png", root), await png(180));
await writeFile(new URL("public/icon-192.png", root), await png(192));
await writeFile(new URL("public/icon-512.png", root), await png(512));

// An .ico file is a small header plus PNG images (allowed since Windows Vista).
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((size) => png(size, { alpha: true })));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const entry = 6 + 16 * i;
  header.writeUInt8(size, entry);
  header.writeUInt8(size, entry + 1);
  header.writeUInt16LE(1, entry + 4); // color planes
  header.writeUInt16LE(32, entry + 6); // bits per pixel
  header.writeUInt32LE(images[i].length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += images[i].length;
});
await writeFile(new URL("src/app/favicon.ico", root), Buffer.concat([header, ...images]));
console.log("Icons written");
