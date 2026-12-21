import fs from "node:fs";
import path from "node:path";

/** Image extensions Markus copies into a document's assets folder. */
export const IMAGE_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "svg",
  "avif",
  "bmp",
];
export const MAX_IMAGE_BYTES = 50 * 1024 * 1024;
const MAX_ATTEMPTS = 1000;
const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

const pad = (n: number) => String(n).padStart(2, "0");

/** `image-YYYYMMDD-HHMMSS` in local time. */
export function bitmapName(now: Date) {
  return (
    "image-" +
    now.getFullYear() +
    pad(now.getMonth() + 1) +
    pad(now.getDate()) +
    "-" +
    pad(now.getHours()) +
    pad(now.getMinutes()) +
    pad(now.getSeconds())
  );
}

/** A filename stem that is safe on every platform, or "" if nothing is left. */
export function sanitize(stem: string) {
  let s = stem
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[.\-_]+|[.\-_]+$/g, "");
  s = Array.from(s).slice(0, 80).join("");
  // Cutting may leave a trailing separator.
  s = s.replace(/[.\-_]+$/g, "");
  if (reserved.test(s)) s = "image-" + s;
  return s;
}

function stemOf(name: string) {
  const ext = path.extname(name);
  return ext ? name.slice(0, -ext.length) : name;
}

/** Alt text for a Markdown image, safe inside `![...]`. */
export function altText(name: string) {
  const stem = name ? stemOf(name) : "";
  if (!stem) return "Image";
  return stem
    .replace(/[\\[\]]/g, "\\$&")
    .replace(/\r\n|\r|\n/g, " ")
    .replace(/…/g, "...");
}

/**
 * Copies an image into `assets/` next to the document under a name that is
 * not taken yet, and returns the relative link and alt text to insert.
 * An empty `name` means a clipboard bitmap, which is always PNG.
 */
export function saveImage(
  docPath: string,
  bytes: Uint8Array,
  name: string,
  now = new Date(),
): { src: string; alt: string } {
  name = path.basename(name || "");
  let ext = "png";
  if (name) {
    ext = path.extname(name).slice(1).toLowerCase();
    if (!IMAGE_EXTENSIONS.includes(ext))
      throw Error(
        "Markus can only add PNG, JPEG, GIF, WebP, SVG, AVIF or BMP images.",
      );
  }
  if (bytes.length > MAX_IMAGE_BYTES)
    throw Error("Images must be 50 MB or smaller.");
  if (!bytes.length) throw Error("The image is empty.");
  const dir = path.join(path.dirname(docPath), "assets");
  if (fs.existsSync(dir) && !fs.statSync(dir).isDirectory())
    throw Error(
      'Can\'t save images: "assets" next to this document isn\'t a folder.',
    );
  fs.mkdirSync(dir, { recursive: true });
  const base = (name && sanitize(stemOf(name))) || bitmapName(now);
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const file = base + (i ? "-" + i : "") + "." + ext;
    try {
      fs.writeFileSync(path.join(dir, file), bytes, { flag: "wx" });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "EEXIST") continue;
      throw e;
    }
    return { src: "assets/" + file, alt: altText(name) };
  }
  throw Error("Couldn't find a free image name.");
}
