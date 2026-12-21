---
issue: 46
type: Feature
risk: medium
files_touched:
  - desktop/images.ts
  - desktop/main.ts
  - src/app.tsx
  - src/editor.ts
  - src/rich.ts
  - src/raw.ts
  - README.md
  - tests/images.test.mjs
  - tests/renderer.mjs
  - tests/smoke.mjs
---

# Spec for #46: Add image support

## Goal

Let users put images into a Markdown document in four ways:

- paste a clipboard bitmap
- paste an image file
- drop an image file
- choose image files with **Insert → Image**

All four use one save path in the main process. It copies the image into
`assets/` next to the document, picks a readable filename that is never
already taken, and returns a relative link for the editor to insert.

## Scope

- A new pure module, `desktop/images.ts`, for naming, the allowlist, the size
  limit and collision-safe writes. It can be unit-tested without Electron.
- The `image` IPC action changes to `image(docPath, bytes, name)`. It keeps
  the original extension and returns `{ src, alt }`.
- A new `pickImage` IPC action opens the file dialog and copies the chosen
  files in the main process. The renderer never sends a file path.
- Paste handler: it handles image files as well as bitmaps, and stops
  re-encoding files to PNG.
- A drop handler on the editor that inserts at the drop point.
- **Insert → Image** opens the picker instead of inserting a placeholder.
- `bmp` is added to the extensions the `markasset:` protocol serves, so every
  allowed format renders.
- The README is updated, plus unit, renderer and desktop smoke tests.

## Non-goals

- Reading the native OS clipboard (`clipboard.readImage`, `CF_HDROP` and so
  on) from the main process. Copied files are handled only when Chromium
  exposes them in `clipboardData.files`.
- Holding images for unsaved documents. They still need a save first.
- Linking in place to an image that is already inside the document folder.
  It is always copied.
- Resizing, compressing or converting image files.
- Images from URLs, and dropping images that are dragged from a web page as
  HTML or URLs rather than as files.
- Dropping Markdown files to open them. This is unchanged.
- Cleaning up asset files that the document no longer references.

## Behaviour

### Shared save path: `desktop/images.ts`

`saveImage(docPath, bytes, name, now = new Date())` returns
`{ src: string, alt: string }`.

1. **Allowlist.** These extensions are allowed, compared case-insensitively:
   `png, jpg, jpeg, gif, webp, svg, avif, bmp`. If `name` is empty, the image
   is a clipboard bitmap and the extension is `png`. Any other extension
   throws `Error("Markus can only add PNG, JPEG, GIF, WebP, SVG, AVIF or BMP images.")`.
2. **Size.** Images over 50 MiB throw
   `Error("Images must be 50 MB or smaller.")`. Empty data throws
   `Error("The image is empty.")`.
3. **Folder.** The folder is `path.join(path.dirname(docPath), "assets")`,
   created with `mkdirSync({ recursive: true })`. If the path exists but isn't
   a folder, Markus throws
   `Error("Can't save images: \"assets\" next to this document isn't a folder.")`.
4. **Base name.**
   - Bitmap (empty `name`): `image-YYYYMMDD-HHMMSS` in local time, taken from
     `now`.
   - File: the original stem, run through `sanitize`:
     - Unicode-normalize to NFC.
     - Replace each run of characters outside `[\p{L}\p{N}._-]` (spaces
       included) with `-`.
     - Collapse repeated `-`.
     - Trim `.`, `-` and `_` from both ends.
     - Cut to 80 characters.
     - If the result is empty, use the bitmap timestamp name instead.
     - If it is a Windows reserved device name (`CON`, `PRN`, `AUX`, `NUL`,
       `COM1`–`COM9`, `LPT1`–`LPT9`, case-insensitive), prefix it with
       `image-`.
   - The extension is written in lower case. `jpeg` stays `jpeg` and is not
     renamed to `jpg`.
5. **Unique write.** Markus tries `base.ext`, then `base-1.ext`,
   `base-2.ext`, and so on, each with `fs.writeFileSync(..., { flag: "wx" })`.
   It catches `EEXIST` and tries the next name. Other errors are rethrown.
   After 1000 attempts it throws `Error("Couldn't find a free image name.")`.
   An existing file is never overwritten.
6. **Return value.**
   - `src` is `"assets/" + file`. Sanitized names contain no spaces,
     parentheses or brackets, so no URL encoding is needed.
   - `alt` is the original stem, without sanitizing, for files and `Image`
     for bitmaps. In the alt text, `\`, `[` and `]` are backslash-escaped,
     newlines become spaces, and `…` becomes `...`. (`Controller.insert`
     swaps the first `…` for the current selection.)

The function is synchronous and uses only `node:fs` and `node:path`, so
`tests/images.test.mjs` can import it directly, the way
`themes.test.mjs` does.

### IPC: `desktop/main.ts`

- `case "image"`: runs `check(a)`, then returns
  `saveImage(a, Buffer.from(b), typeof c === "string" ? path.basename(c) : "")`.
  `path.basename` removes any directory part the renderer sends.
- `case "pickImage"`:
  - Runs `check(a)`.
  - Calls `dialog.showOpenDialog(win, { title: "Insert Image", properties: ["openFile", "multiSelections"], filters: [{ name: "Images", extensions: [allowlist] }] })`.
  - Returns `[]` if the user cancels.
  - Otherwise, for each chosen path in order: `fs.statSync`, the 50 MiB
    check, `fs.readFileSync`, then
    `saveImage(a, bytes, path.basename(p))`. It returns the array of
    `{ src, alt }`.
  - The chosen paths are **not** added to `allowed` or `roots`.
- The `markasset` protocol regex becomes
  `/\.(png|gif|jpe?g|webp|svg|avif|bmp|woff2?|ttf|otf)$/i`.
- The Insert menu keeps its `Image` entry. The label doesn't change.
- `desktop/preload.ts` is unchanged, because `call` already forwards any
  action.

### Renderer: `src/app.tsx`

`addImages(items, at?)` is a shared helper:

1. If settings are open, or `ctl` doesn't exist, it returns.
2. Let `d = current()`. If `d.path` is empty, it runs `await save()`. If
   `save()` returns a falsy value (the user cancelled), it returns and
   nothing is written.
3. For each item, in order, it runs `await call("image", d.path, bytes, name)`.
   - A clipboard bitmap is sent with `name = ""`. If its type is
     `image/png`, the bytes go as they are. Otherwise it is converted to PNG
     on a canvas, the way the code does now.
   - A file is sent with `name = file.name` and its unchanged bytes from
     `file.arrayBuffer()`.
4. The links are joined with a single space:
   `![alt](src) ![alt](src)`. They are inserted with `ctl.insert(...)`, or
   `ctl.insertAt(...)` when `at` is given. This only happens if
   `d === current()` and `ctl` still exists.
5. Any error goes to the existing `fail(reason(e))` banner. If one image
   fails, the links for images already saved are still inserted, then the
   error is shown.

**Paste** (the existing window `paste` listener, capture phase):

- It collects the files in `clipboardData.files` whose `type` starts with
  `image/` or whose extension is on the allowlist.
- If there are none, it returns without intercepting, so text paste works as
  before.
- A file counts as a clipboard bitmap when there is exactly one file, its
  name is `image.png` (Chromium's name for raw clipboard bitmaps) and its
  `type` is `image/png`. Every other file is treated as a file.
- It calls `e.preventDefault()` and `e.stopPropagation()`, then
  `addImages(...)`.

**Drop** (new window listeners, capture phase):

- `dragover`: if `dataTransfer.types` includes `Files` and the target is
  inside the editor (`#write` or `#source`), it calls `preventDefault()` and
  sets `dropEffect = "copy"`.
- `drop`: it collects the image files, using the same test as paste. Files
  are always treated as files, never as bitmaps.
  - If there are none, it returns and the editors' own drop handling is
    unchanged.
  - Otherwise it calls `preventDefault()` and `stopPropagation()`, then
    `addImages(files, { x: e.clientX, y: e.clientY })`.
- Non-image files in a mixed drop are skipped without a message.

**Insert → Image**:

- `tasks.Image` is removed from `src/editor.ts`, so the command falls
  through to `switch (cmd)`.
- `case "Image"`:
  - If `ctl` doesn't exist, it returns.
  - Save-first gate: same as step 2 above.
  - It runs `const list = await call("pickImage", d.path)`. An empty list
    inserts nothing. Otherwise it inserts the joined links at the cursor.
  - Errors go to `fail(reason(e))`.
- `"Image"` is added to the list of commands that are ignored while
  settings are open. Before, `tasks[cmd]` covered it.

### Editors: `src/editor.ts`, `src/rich.ts`, `src/raw.ts`

- `Controller` gets `insertAt(s: string, x: number, y: number)`. It moves
  the selection to `view.posAtCoords({ left: x, top: y })` and then behaves
  like `insert(s)`. If `posAtCoords` returns null, it inserts at the current
  selection.
- Rich: a `TextSelection` at `pos.pos`. Raw: a CodeMirror cursor at the
  returned offset.

## Edge cases

| Case | Expected |
| --- | --- |
| Unsaved document, user cancels the save | Nothing is written and nothing is inserted. |
| `assets/` missing | It is created. |
| `assets` is a file | Error banner with the "isn't a folder" message. Nothing is inserted. |
| `photo.jpg` already in `assets/` | Saved as `photo-1.jpg`. The original is untouched. |
| Two screenshots pasted in the same second | `image-…-HHMMSS.png`, then `image-…-HHMMSS-1.png`. |
| File name `My Lake (2024).JPG` | `assets/My-Lake-2024.jpg`, alt `My Lake (2024)`. |
| File name `日本 写真.png` | `assets/日本-写真.png`. Letters are kept. |
| File name made only of symbols, e.g. `###.png` | Timestamp name. |
| Name `con.png` | `image-con.png`. |
| `.exe` or `.pdf` dropped alone | Not intercepted, so the editor's default happens. |
| `.tiff` or `.heic` picked by typing a path in the dialog | Allowlist error banner. |
| A file over 50 MiB | Size error banner, and no file is written. |
| User switches document while a save is still running | The file is written but not inserted into the other document. This matches the current paste behaviour. |
| Raw (source) view | Paste, drop and Insert → Image work, inserting Markdown text. |
| GIF | Bytes kept, so the animation is preserved. |
| SVG | Copied as it is. It renders through `<img>`, which runs no scripts. |
| Selection active during paste | The link replaces the selection, the way `insert` does now. |
| Alt containing `]` | Escaped as `\]`, so the link stays valid. |

## Tests that prove it

**`tests/images.test.mjs`** (new; `node --test`; uses temp folders):

- A bitmap with `name = ""` and a fixed `now` writes
  `assets/image-20261221-093005.png` and returns alt `Image`.
- `assets/` is created when it is missing.
- `photo.JPG` becomes `photo.jpg`. Writing it again gives `photo-1.jpg`, and
  the bytes of the first file are unchanged.
- Sanitizing:
  - `My Lake (2024).png` becomes `My-Lake-2024.png`
  - `日本 写真.png` keeps its letters
  - `###.png` gets the timestamp name
  - `con.png` becomes `image-con.png`
- `evil.exe`, `a.tiff` and a name with no extension all throw the allowlist
  error.
- Empty bytes throw. More than 50 MiB throws, checked with a `length` stub or
  a real buffer.
- `assets` as a plain file throws the "isn't a folder" error.
- An alt containing `[`, `]`, `\` and `…` is escaped.

**`tests/renderer.mjs`** (stubbed `call`):

- The stub records `image` calls and returns
  `{ src: "assets/" + name-or-bitmap, alt }`. `pickImage` returns two
  entries.
- Pasting a synthetic `ClipboardEvent` whose `DataTransfer` holds
  `new File([...], "lake view.jpg", { type: "image/jpeg" })`: the `image`
  call gets the name `lake view.jpg` and the unchanged bytes, and the
  document contains the returned link.
- Pasting a `File` named `image.png` of type `image/png`: the `image` call
  gets name `""`.
- Pasting plain text with no files: there is no `image` call and the text is
  pasted as usual.
- A synthetic `drop` on `#write` at the coordinates of a known paragraph:
  the link is inserted in that paragraph.
- The command `Image`: `pickImage` is called and both links are inserted,
  joined by a space. No `![…](assets/image.png)` placeholder appears.
- An untitled document plus the `Image` command, with `save` stubbed to
  cancel: there is no `pickImage` call.

**`tests/smoke.mjs`** (real Electron):

- Open `Trail planner.md`. Paste a synthetic `ClipboardEvent` holding a small
  real PNG file named `ridge map.png`. Then:
  - `Trips/assets/ridge-map.png` exists and is byte-identical to the source
  - source view contains `![ridge map](assets/ridge-map.png)`
  - in rich view, the `img` has a `markasset://` `src` and
    `naturalWidth > 0`, so it really renders
- Replace `dialog.showOpenDialog` through `app.evaluate` so it returns a temp
  GIF. Send the `Image` command. Then `Trips/assets/<name>.gif` exists and
  its link is in the document.
- Paste `ridge map.png` again: `ridge-map-1.png` is created and the first
  file is unchanged.

Existing suites (`npm test`, `npm run test:renderer`,
`npm run test:desktop`) must stay green.

## Risks

- **Writing files from IPC.** `image` and `pickImage` write into the
  document's folder. They are limited by `check(docPath)`, an extension
  allowlist, `path.basename` on the renderer-sent name, the sanitizer and
  `wx`. Chosen paths never join `allowed`. A mistake here could write outside
  `assets/` or overwrite a file, so the unit tests cover traversal-like names
  such as `../x.png` and `a/b.png`.
- **Platform differences in clipboard files.** Whether a file copied in
  Explorer or Finder appears in `clipboardData.files` depends on the platform
  and the Chromium version. Where it doesn't, the user can drop the file or
  use Insert → Image instead. The README will say so.
- **The bitmap heuristic.** A real file named `image.png` pasted on its own
  is treated as a bitmap and gets a timestamp name. Nothing is lost, and the
  only cost is the name.
- **Drop handling clashing with the editors' built-in drag behaviour.**
  Images are intercepted only when the drop holds image files, so dragging
  text inside the editor isn't affected.
- **Large IPC payloads.** These are capped at 50 MiB.
