import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import {
  saveImage,
  sanitize,
  altText,
  bitmapName,
  MAX_IMAGE_BYTES,
} from "../desktop/images.ts";

const now = new Date(2026, 11, 21, 9, 30, 5);
const bytes = (s = "img") => new Uint8Array(Buffer.from(s));
const allowlist =
  "Markus can only add PNG, JPEG, GIF, WebP, SVG, AVIF or BMP images.";

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "markus-images-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, doc: path.join(dir, "Note.md"), assets: path.join(dir, "assets") };
}

test("a clipboard bitmap gets a timestamp name and creates assets/", (t) => {
  const { doc, assets } = fixture(t);
  assert.equal(fs.existsSync(assets), false);
  const r = saveImage(doc, bytes(), "", now);
  assert.deepEqual(r, { src: "assets/image-20261221-093005.png", alt: "Image" });
  assert.equal(fs.statSync(assets).isDirectory(), true);
  assert.equal(
    fs.readFileSync(path.join(assets, "image-20261221-093005.png"), "utf8"),
    "img",
  );
  assert.equal(bitmapName(now), "image-20261221-093005");
});

test("two bitmaps in the same second get a suffix", (t) => {
  const { doc } = fixture(t);
  saveImage(doc, bytes(), "", now);
  assert.equal(
    saveImage(doc, bytes(), "", now).src,
    "assets/image-20261221-093005-1.png",
  );
});

test("files keep their extension in lower case and never overwrite", (t) => {
  const { doc, assets } = fixture(t);
  const first = saveImage(doc, bytes("first"), "photo.JPG", now);
  assert.deepEqual(first, { src: "assets/photo.jpg", alt: "photo" });
  const second = saveImage(doc, bytes("second"), "photo.JPG", now);
  assert.equal(second.src, "assets/photo-1.jpg");
  assert.equal(fs.readFileSync(path.join(assets, "photo.jpg"), "utf8"), "first");
  assert.equal(fs.readFileSync(path.join(assets, "photo-1.jpg"), "utf8"), "second");
  assert.equal(saveImage(doc, bytes(), "a.jpeg", now).src, "assets/a.jpeg");
});

test("names are sanitized", (t) => {
  const { doc } = fixture(t);
  assert.deepEqual(saveImage(doc, bytes(), "My Lake (2024).png", now), {
    src: "assets/My-Lake-2024.png",
    alt: "My Lake (2024)",
  });
  assert.equal(saveImage(doc, bytes(), "日本 写真.png", now).src, "assets/日本-写真.png");
  assert.equal(
    saveImage(doc, bytes(), "###.png", now).src,
    "assets/image-20261221-093005.png",
  );
  assert.equal(saveImage(doc, bytes(), "con.png", now).src, "assets/image-con.png");
  assert.equal(saveImage(doc, bytes(), "LPT9.gif", now).src, "assets/image-LPT9.gif");
  assert.equal(sanitize("--a  b__"), "a-b");
  assert.equal(sanitize("x".repeat(200)).length, 80);
  assert.equal(sanitize("Café"), "Café");
});

test("traversal-like names land inside assets/", (t) => {
  const { dir, doc } = fixture(t);
  assert.equal(saveImage(doc, bytes(), "../x.png", now).src, "assets/x.png");
  assert.equal(saveImage(doc, bytes(), "a/b.png", now).src, "assets/b.png");
  assert.equal(fs.existsSync(path.join(dir, "x.png")), false);
  assert.equal(fs.existsSync(path.join(dir, "..", "x.png")), false);
  assert.deepEqual(fs.readdirSync(dir).sort(), ["assets"]);
});

test("only allowed image types are accepted", (t) => {
  const { doc, assets } = fixture(t);
  for (const name of ["evil.exe", "a.tiff", "noextension", "x.pdf"])
    assert.throws(() => saveImage(doc, bytes(), name, now), { message: allowlist });
  for (const ext of ["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "bmp"])
    saveImage(doc, bytes(), "ok." + ext.toUpperCase(), now);
  assert.equal(fs.readdirSync(assets).length, 8);
});

test("empty and oversized images are rejected without writing", (t) => {
  const { doc, assets } = fixture(t);
  assert.throws(() => saveImage(doc, new Uint8Array(0), "a.png", now), {
    message: "The image is empty.",
  });
  assert.throws(
    () => saveImage(doc, { length: MAX_IMAGE_BYTES + 1 }, "a.png", now),
    { message: "Images must be 50 MB or smaller." },
  );
  assert.throws(
    () => saveImage(doc, new Uint8Array(MAX_IMAGE_BYTES + 1), "", now),
    { message: "Images must be 50 MB or smaller." },
  );
  assert.equal(fs.existsSync(assets), false);
});

test("assets as a plain file is an error", (t) => {
  const { doc, assets } = fixture(t);
  fs.writeFileSync(assets, "not a folder");
  assert.throws(() => saveImage(doc, bytes(), "a.png", now), {
    message: "Can't save images: \"assets\" next to this document isn't a folder.",
  });
});

test("alt text is escaped", (t) => {
  const { doc } = fixture(t);
  assert.equal(saveImage(doc, bytes(), "a [b] c… d.png", now).alt, "a \\[b\\] c... d");
  // A backslash is a path separator on Windows, so test escaping directly.
  assert.equal(altText("a\\b.png"), "a\\\\b");
  assert.equal(altText("line\none.png"), "line one");
  assert.equal(altText(""), "Image");
});
