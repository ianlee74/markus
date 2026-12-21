# Plan for #46: Add image support

Build the steps in this order. Each step should leave the existing suites
green.

1. **Write the pure save helper.**
   - Files: `desktop/images.ts` (new), `tests/images.test.mjs` (new).
   - Export:
     - `IMAGE_EXTENSIONS`
     - `MAX_IMAGE_BYTES` (50 MiB)
     - `sanitize(stem)`
     - `bitmapName(now)`
     - `altText(name)`
     - `saveImage(docPath, bytes, name, now?)`
   - Follow spec.md › Behaviour › Shared save path.
   - Check: `npm test` passes, including every case in spec.md ›
     `tests/images.test.mjs`. Include the traversal names `../x.png` and
     `a/b.png`, which must land in `assets/` as `x.png` and `b.png`, because
     `path.basename` runs first.

2. **Rework the `image` action and add `pickImage`.**
   - File: `desktop/main.ts`.
   - Make `image` call `saveImage` with the `path.basename` of the name.
   - Add `pickImage` with the "Insert Image" dialog filtered to
     `IMAGE_EXTENSIONS`. It runs the size check before reading and doesn't
     add chosen paths to `allowed`.
   - Add `bmp` to the `markasset` protocol regex.
   - Check: `npm run build` type-checks. Read the diff and confirm that no
     chosen path is added to `allowed` or `roots`.

3. **Add `insertAt` to the editor controller.**
   - Files: `src/editor.ts` (the `Controller` type), `src/rich.ts` and
     `src/raw.ts` (the implementations).
   - It moves the selection with `posAtCoords`, falls back to the current
     selection, and then reuses `insert`.
   - Check: `npm run build`.

4. **Add the shared `addImages` helper and rework paste.**
   - File: `src/app.tsx`.
   - Follow the save-first gate, bitmap detection, single-space joining and
     error banner in spec.md.
   - Only re-encode non-PNG bitmaps on the canvas.
   - Check: a renderer test of paste handling for a file, a bitmap and plain
     text, added in step 7.

5. **Add drag-and-drop.**
   - File: `src/app.tsx`.
   - Add capture-phase `dragover` and `drop` listeners that act only on image
     files over `#write` or `#source`.
   - Check: a renderer drop test, added in step 7. By hand, dragging text
     inside the editor still works.

6. **Make Insert → Image a file picker.**
   - Files: `src/editor.ts` (remove `tasks.Image`), `src/app.tsx`
     (`case "Image"`, and add `"Image"` to the list of commands ignored in
     settings).
   - Check: the renderer test for the `Image` command, added in step 7. With
     `npm start`, the Insert menu → Image opens the "Insert Image" dialog.

7. **Renderer tests.**
   - File: `tests/renderer.mjs`.
   - Extend the `call` stub for `image` and `pickImage`, then add the cases
     in spec.md › `tests/renderer.mjs`.
   - Check: `npm run test:renderer`.

8. **Desktop smoke tests.**
   - File: `tests/smoke.mjs`.
   - Paste a real PNG into `Trail planner.md`. Insert a GIF through a stubbed
     `dialog.showOpenDialog`. Then check the collision suffix, byte identity
     and `naturalWidth > 0`.
   - Check: `npm run test:desktop`.

9. **Update the user docs.**
   - File: `README.md`.
   - Apply the changes in design.md › User docs.
   - Check: read the README and confirm it matches the behaviour, with no
     mention of UUID names.
