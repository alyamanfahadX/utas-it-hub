// Thmanyah Sans, the site's typeface (https://font.thmanyah.com).
//
// Its licence allows the web only inside a packaged, obfuscated build, and never as font files that
// people can download. This repository is public, so it holds the font encrypted (assets/thmanyah.enc)
// and only a build that has FONT_KEY can open it. The build turns it into one script that registers the
// font in the page. Without the key the site falls back to IBM Plex Sans Arabic.
//
// Never commit the font files. To encrypt a new release of the font:
//   FONT_KEY=<key> node scripts/thmanyah.mjs <folder with the official woff2 files>
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "../..");
const blob = join(root, "assets/thmanyah.enc");
const outDir = join(root, "public/type");
const faces = [["Regular", 400], ["Medium", 500], ["Bold", 700]];

function readKey() {
  const key = Buffer.from(process.env.FONT_KEY ?? "", "base64");
  if (key.length !== 32) throw new Error("FONT_KEY must be 32 bytes in base64");
  return key;
}

/** iv (12) + tag (16) + the encrypted files, each with its length in front. */
function encrypt(dir) {
  const files = faces.flatMap(([name]) => {
    const file = readFileSync(join(dir, `thmanyahsans-${name}.woff2`));
    const size = Buffer.alloc(4);
    size.writeUInt32LE(file.length);
    return [size, file];
  });
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", readKey(), iv);
  const body = Buffer.concat([cipher.update(Buffer.concat(files)), cipher.final()]);
  mkdirSync(join(root, "assets"), { recursive: true });
  writeFileSync(blob, Buffer.concat([iv, cipher.getAuthTag(), body]));
}

function decrypt() {
  const data = readFileSync(blob);
  const decipher = createDecipheriv("aes-256-gcm", readKey(), data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  const all = Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
  const files = [];
  for (let at = 0; at < all.length; ) {
    const size = all.readUInt32LE(at);
    files.push(all.subarray(at + 4, at + 4 + size));
    at += 4 + size;
  }
  return files;
}

/** Runs in the browser. All weights are added together, so the text changes once. */
function register(data, seed, sizes, weights) {
  const text = atob(data);
  const bytes = new Uint8Array(text.length);
  for (let i = 0, x = seed; i < bytes.length; i++) {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    bytes[i] = text.charCodeAt(i) ^ (x & 255);
  }
  let at = 0;
  Promise.all(sizes.map((size, i) => new FontFace("Thmanyah Sans", bytes.slice(at, (at += size)), { weight: weights[i] }).load()))
    .then((loaded) => loaded.forEach((face) => document.fonts.add(face)), () => {});
}

/** Writes the script when the key is there, and returns its address on the site ("" without the key). */
export function buildThmanyah() {
  if (!process.env.FONT_KEY) {
    rmSync(outDir, { recursive: true, force: true });
    return "";
  }
  const files = decrypt();
  const bytes = Buffer.concat(files);
  const seed = createHash("sha256").update(bytes).digest().readInt32LE() || 1;
  for (let i = 0, x = seed; i < bytes.length; i++) {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    bytes[i] ^= x & 255;
  }
  const args = [bytes.toString("base64"), seed, files.map((f) => f.length), faces.map(([, weight]) => String(weight))];
  const code = `/* thmanyah sans, (c) thmanyah Publishing and Distribution. Not for reuse: get it from https://font.thmanyah.com */\n(${register})(${args.map((a) => JSON.stringify(a)).join(",")});\n`;
  const name = `${createHash("sha256").update(code).digest("hex").slice(0, 16)}.js`;
  if (!existsSync(join(outDir, name))) {
    rmSync(outDir, { recursive: true, force: true });
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, name), code);
  }
  return `/type/${name}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) encrypt(process.argv[2]);
