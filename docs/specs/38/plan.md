# Plan: Fix Zoom (#38)

1. **Check click accuracy under CSS zoom first.**
   - In `src/style.css`, add the `article > #write, article > #source { zoom: var(--zoom, 1); }` rule.
   - In `src/app.tsx`, set the `--zoom` inline property on `<article>` from `zoomScale(s.zoom)`.
   - In `src/model.ts`, add `zoomScale`.
   - In `tests/renderer.mjs`, add the click-accuracy test from spec test 8. It runs at +4 and at −3, in both the rich and the raw view.
   - **Check:** run `npm run build && npm run test:renderer`. The caret must land at the clicked word in both views.
   - **If the test fails:** switch the failing view to the font-size fallback described under Risks in `spec.md`, and note the change in the commit.
2. **Stop Electron page zoom in the renderer.** In `src/app.tsx`:
   - `zoom()` stops calling `call("zoom")`.
   - `start()` drops `call("zoom", s.zoom)`.

   **Check:** `window.log` never contains `"zoom"` (spec renderer test 1).
3. **Limit Ctrl/⌘+wheel to the document.** In the `src/app.tsx` wheel listener:
   - always call `preventDefault`/`stopPropagation` when the modifier is held;
   - zoom only when the event target is inside `article` and Settings is closed;
   - otherwise reset the accumulator.

   **Check:** spec renderer tests 4 and 5.
4. **Keep print at 100%.** In `src/style.css`, add the `zoom: 1 !important` rule for `article > #write, article > #source` to `@media print`.
   - **Check:** spec renderer test 10 (`emulateMedia` print).
   - **Check:** spec renderer test 9 (exported HTML carries no zoom).
5. **Reset page zoom in the main process.** In `desktop/main.ts`:
   - remove `case "zoom"` and the `clampZoom` import;
   - add a `did-finish-load` handler that calls `win.webContents.setZoomLevel(0)`.

   **Check:** `npm run build` type-checks.
6. **Rewrite the renderer zoom tests.** In `tests/renderer.mjs`:
   - replace the old block at lines 102–155, which relies on `window.zooms`, with spec tests 1–7 and 11. Test 7 now asserts a computed zoom of about 1.728 after reload.
   - remove the now-unused `zoom` branch from the mock `call`, or leave it. Test 1 only checks `window.log`.

   **Check:** `npm run test:renderer` passes, including the later #19 width-ratio and Settings layout checks.
7. **Unit test.** In `tests/files.test.mjs`, add the `zoomScale` assertions.
   - **Check:** `npm test`.
8. **Desktop smoke test.** In `tests/smoke.mjs`:
   - change both `getZoomLevel()` assertions to expect 0;
   - add the computed-zoom checks on the document element;
   - add the stale-page-zoom reload check.

   **Check:** `npm run test:desktop`.
9. **Docs.** In `README.md`:
   - change the zoom rows to say "Ctrl+wheel over the document" and "⌘+wheel over the document";
   - replace "Markus remembers the zoom level between sessions." with the sentence in `design.md`.

   **Check:** read the rendered README.
10. **Manual check.** Run `npm start` with a folder open, a Mermaid diagram, math, frontmatter and an imported zip theme. Then:
    - zoom to +4 and −3 in both views;
    - confirm that the header and sidebar don't change and that the text has no horizontal overflow;
    - run Print preview and Export PDF and confirm both are at 100%.
