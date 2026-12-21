# 0046: Add image support (#46)

**Built.** A user can add an image four ways: paste a screenshot, paste an image file, drop image files on the editor, or choose files with **Insert → Image**. That command now opens a native "Insert Image" dialog that accepts several files, where before it inserted placeholder text. All four go through one save step, `saveImage` in the new `desktop/images.ts`. It copies the bytes into `assets/` next to the document, creating the folder if needed, and returns `{ src, alt }`. The renderer then inserts `![alt](assets/name)`. In `desktop/main.ts` the `image` action calls `saveImage`, a new `pickImage` action runs the dialog, and the `markasset` protocol now serves `bmp`. In `src/app.tsx`, `addImages` handles paste and drop, and `Controller.insertAt` (in `src/rich.ts` and `src/raw.ts`) inserts a dropped image where it lands. The README has a new Images section. Tests: new `tests/images.test.mjs`, new image cases in `tests/renderer.mjs`, and a real-Electron round trip in `tests/smoke.mjs`.

**Decisions** (defaults from the intent, since the open questions weren't answered)
- **Image files keep their bytes and format.** Only clipboard bitmaps become PNG, and a bitmap that is already PNG isn't re-encoded. Turned down: converting everything to PNG, as the old paste code did, which lost GIF animation and made JPEGs bigger.
- **Readable names instead of UUIDs.** Files keep their name, with spaces and symbols replaced by `-`, Windows device names prefixed with `image-`, and `path.basename` applied first so names like `../x.png` stay inside `assets/`. Screenshots are named `image-YYYYMMDD-HHMMSS.png` in local time. The alt text is the original file name without its extension, escaped, or `Image` for a screenshot.
- **Never overwrite.** Files are written with flag `wx`, and on a collision Markus tries `-1`, `-2` and so on, giving up after 1000 tries with an error.
- **Limits:** PNG, JPEG, GIF, WebP, SVG, AVIF and BMP only, up to 50 MB each. `pickImage` checks the size before reading the file. An `assets` that is a file, not a folder, gives a clear error.
- **Images are always copied,** even if they're already inside the document folder. This keeps things simple. Files chosen in the dialog are read in the main process and never added to `allowed`.
- **An untitled document is saved first.** If the user cancels the save, nothing is inserted. While settings are open, paste, drop and Insert → Image do nothing.
- **Drop** uses capture-phase listeners. They act only on image files dropped on `#write` or `#source`, so other drops behave as before. The rich editor uses `TextSelection.near` to place the drop position safely.

**Departure from the plan.** Milkdown's inline insert went through the DOM and copied an image's alt text into its title, giving `![x](src "x")`. The old paste code had the same bug. The rich editor's `insert` now parses a single line of Markdown and inserts the paragraph's inline content directly. Other inline inserts such as Bold and Link take the same route, and the full renderer suite still passes. The backslash alt-escaping test calls `altText` directly, because a backslash is a folder separator on Windows.

**Verified.** `npm run build`, `npm test` (42/42), `npm run test:renderer` and `npm run test:desktop` all passed. `npm ci` blocked the packages' install scripts, but the Electron binary was already there.

**Not done.** Pasting a file copied in Explorer or Finder depends on the system. The README points users to drop or Insert → Image if pasting doesn't work.
