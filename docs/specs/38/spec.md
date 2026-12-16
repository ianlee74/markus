---
issue: 38
type: Bug
risk: medium
files_touched:
  - desktop/main.ts
  - src/model.ts
  - src/app.tsx
  - src/style.css
  - tests/files.test.mjs
  - tests/renderer.mjs
  - tests/smoke.mjs
  - README.md
---

# Spec: Fix Zoom (#38)

## Goal
Zoom scales only the document. The title bar, sidebar, find bar, notices, Settings page and dialogs keep their normal size. Electron page zoom stays at 0 at all times.

## Scope
- Replace Electron page zoom (`webContents.setZoomLevel`) with CSS `zoom` on the document element only: `#write` in the rich view and `#source` in the raw view.
- Keep the zoom model that exists today: `Session.zoom` is an integer from −3 to +4, and `clampZoom` is unchanged. Each step maps to a scale of `1.2 ** zoom`, the same factor Chromium uses per page-zoom level. At each step the document is as big as it was before, and saved sessions need no migration.
- Ctrl/⌘+wheel zooms only when the pointer is over the document (`article`).
- Clear any page zoom left over from older versions when the app starts.
- Print, Export PDF and Export HTML always render at 100%.
- Update the README and the zoom tests.

## Non-goals
- No zoom indicator and no percentage display.
- No change to the steps, range, keyboard shortcuts or menu labels (Zoom In, Zoom Out, Reset Zoom).
- No separate zoom for each document or each view. Rich and raw views share `Session.zoom`.
- No zoom for the Settings page, sidebar, header, find bar, notices, the empty-state footer or confirm dialogs.
- No pinch-zoom work beyond what the Ctrl+wheel handler already covers. Chromium reports trackpad pinch as Ctrl+wheel.

## Behaviour

### Model (`src/model.ts`)
- Add `export function zoomScale(z: unknown): number { return 1.2 ** clampZoom(z); }`.
- `ZOOM_MIN`, `ZOOM_MAX`, `clampZoom`, `Session.zoom` and `empty.zoom = 0` stay as they are.

### Renderer (`src/app.tsx`)
- **`zoom(level)`:** sets `s.zoom = clampZoom(level)` and calls `changed()`. It no longer calls `call("zoom", …)`.
- **`start()`:** keeps `s.zoom = clampZoom(s.zoom)` and drops the `call("zoom", s.zoom)` line.
- **`<article>`:** gets an inline custom property:
  ```tsx
  style={{ "--zoom": String(zoomScale(s.zoom)) } as React.CSSProperties}
  ```
  The property sits on `article`, not on `#write` or `#source`:
  - `article` survives the keyed `Editor` remounts.
  - `exportDoc()` clones `#write`, and a property on `article` stays out of that clone.
- **Keyboard and menu:** Zoom In, Zoom Out and Reset Zoom keep their current paths: the `command()` cases, the `zoomKeys` map and the menu accelerators. They still change `s.zoom` while Settings is open. Settings stays unscaled, and the new zoom is visible on return to the editor.
- **Ctrl/⌘+wheel listener:** stays on `window`, in the capture phase, with `passive: false`. Whenever the modifier is held, it calls `preventDefault()` and `stopPropagation()`, so Chromium never page-zooms and the area never scrolls. It changes the zoom only when all of these hold:
  - `settings` is false;
  - `(e.target as Element).closest?.("article")` is truthy.

  Otherwise it resets `wheelAcc` to 0 and returns. The 100 px accumulator (`WHEEL_STEP`) and the 250 ms reset stay.

### Styles (`src/style.css`)
- Add:
  ```css
  article > #write,
  article > #source {
    zoom: var(--zoom, 1);
  }
  ```
  CSS `zoom` scales everything inside the element:
  - fonts, including the sizes a theme sets on `#write`;
  - images, Mermaid SVG, KaTeX and the frontmatter card;
  - code fences, px padding and the CodeMirror gutter.

  Percentage widths and heights are not scaled:
  - `#write` keeps its `max-width: max(75%, …)` column from #19, and text reflows inside it.
  - `#source` keeps `height: 100%`, so CodeMirror still fills the article.
- In the existing `@media print` block, add `article > #write, article > #source { zoom: 1 !important; }`. Print and Export PDF print the live window, so they come out at 100%.
- No change to `header`, `aside`, `.bar`, `.notice`, `footer`, `.settings` or `dialog`.

### Main process (`desktop/main.ts`)
- Remove `case "zoom"` from the IPC switch, and remove `clampZoom` from the `../src/model` import.
- After the `BrowserWindow` is created, register:
  ```ts
  win.webContents.on("did-finish-load", () => win.webContents.setZoomLevel(0))
  ```
  Chromium keeps page zoom per origin, so a level set by v1.1.8 could otherwise come back. Running on every load also covers reloads.

### Export
- `exportDoc()` is unchanged.
  - **Export HTML:** the standalone file has no `article` element and no `--zoom` value. The new rule doesn't match, so the file renders at 100%.
  - **Export PDF and Print:** these use the live page, and the print rule forces zoom 1.

## Edge cases
- **Saved `zoom` from v1.1.8 (−3..4):** applied as `1.2 ** zoom` to the document only. Bad values (NaN, strings, out of range) are clamped as today.
- **Page zoom saved by Chromium from v1.1.8:** reset to 0 on load.
- **Ctrl+wheel over the header, sidebar, find bar, notices or Settings:** no zoom and no scroll, and the accumulator is reset. Ctrl+wheel over the document's scrollbar counts as over `article` and zooms.
- **Find bar and conflict notice inside `<main>`:** they sit outside `article`, so they stay unscaled.
- **Empty-state footer:** it sits outside `article`, so it stays unscaled.
- **Switching rich ↔ raw, switching documents, or remounting the `Editor`:** the zoom carries over, because it lives on `article`.
- **Full screen:** the header still reveals on hover at normal size.
- **Imported CSS and zip themes:** they still scale, even when they set `#write { font-size }` or `max-width` in px, because `zoom` multiplies whatever the theme sets. A theme that sets `zoom` on `#write` itself would override the zoom. That case is not supported.
- **At +4 (≈207%):**
  - Rich view: the column stays at the #19 width ratio, with no horizontal scroll in `article` at 1200 px. Wide tables, code and diagrams scroll inside their own `.fence`/`pre` as today.
  - Raw view: the zoom wraps or scrolls according to Word Wrap, as text does today.
- **At −3 (≈58%):** the text is small but stays legible and clickable.
- **Search highlights (`mark`, `.found`) and the task-list checkbox hit area:** they scale with the content. The checkbox click test in `tests/renderer.mjs` still passes, because it runs at zoom 0.

## Tests that prove it

### `tests/files.test.mjs`
- Keep the `clampZoom` assertions.
- Add these `zoomScale` checks:
  - `zoomScale(0) === 1`
  - `zoomScale(1) ≈ 1.2`
  - `zoomScale(9) === zoomScale(4)`
  - `zoomScale("x") === 1`

### `tests/renderer.mjs`
Replace the block at lines 102–155, which asserts `window.zooms`, with the checks below. That array stays empty once the renderer stops calling `call("zoom")`.
1. **Nothing reaches Electron:** after zoom actions, `window.log` never contains `"zoom"`.
2. **Only the document grows:** record bounding boxes of the `header`, the `aside` and the first `#write p` at zoom 0, then press Ctrl/⌘+= twice.
   - The `#write p` height grows by about 1.44× (±5%).
   - The `header` height and `aside` width stay the same (±0.5 px).
   - `getComputedStyle(#write).zoom` is about 1.44.
   - `session.zoom` is 2 once saved.
3. **Raw view:** toggle Markdown. A `.cm-line` is taller than at zoom 0. The `#source` height matches the `article` client height (±1 px). The `header` is unchanged.
4. **Ctrl+wheel over the document:** with the pointer over `article`, Ctrl+wheel down (100) zooms out by one step, and the scroller position is unchanged (keep the existing "must not scroll" assertion).
5. **Ctrl+wheel elsewhere:** with the pointer over `aside`, then over `header`, Ctrl+wheel up and down leaves `session.zoom` and the `#write` computed zoom unchanged.
6. **Settings stays unscaled:** open Settings at zoom ≠ 0. The `.settings` heading size equals its size at zoom 0. Ctrl/⌘+- still lowers `session.zoom` (keep the existing assertion). Close Settings, and the document shows the new zoom.
7. **Restore after reload:** reload with `session.zoom = 3`. The `#write` computed zoom is about 1.728 on start.
8. **Click accuracy, at +4 and at −3, in both views:**
   - Find the client rect of the word "lake" in "Follow the ridge to the lake." with a DOM `Range`.
   - Click 1 px inside its left edge, then type `Q`.
   - Rich view: the paragraph text contains `Qlake`.
   - Raw view: `.cm-content` contains `Qlake`.
   - Undo after each check.
9. **Export HTML at zoom ≠ 0:** `window.exported` contains no `--zoom` value or `zoom:` declaration in the body markup, and `#write` in the exported document has no inline style.
10. **Print media:** with `p.emulateMedia({ media: "print" })` at zoom ≠ 0, `getComputedStyle(#write).zoom === "1"`. Reset the media afterwards.
11. **Back to 0:** press Ctrl/⌘+0, and wait for `session.zoom === 0` before the rest of the suite runs. The later layout tests, such as the #19 0.75 width ratio, assume zoom 0.

### `tests/smoke.mjs` (packaged Electron)
- **First launch:** press `mod+=` twice. Then:
  - `recovery.json` still has `zoom: 2`;
  - `webContents.getZoomLevel()` is **0**;
  - the document element (`#source` or `#write`) has a computed zoom of about 1.44.
- **Stale-zoom check:** still in the first launch, call `app.evaluate(...setZoomLevel(2))`, reload the page, and assert that `getZoomLevel()` is back to 0.
- **Second launch:** `getZoomLevel()` is 0, and the document computed zoom is about 1.44. After `mod+0`, it is 1.

## Risks
- **Editor hit-testing under CSS `zoom` (main risk):**
  - Electron 40's Chromium uses standardized CSS zoom, where `getBoundingClientRect` and event coordinates agree. ProseMirror and CodeMirror 6.44 have not been checked under it here.
  - Renderer test 8 must pass before anything else is built on top (plan step 1).
  - **Fallback for the raw view:** if CodeMirror misplaces the caret, drop `zoom` on `#source` and use `article > #source .cm-editor { font-size: calc(16px * var(--zoom, 1)); }`. CodeMirror re-measures when the font changes. The gutter and padding then stay unscaled.
  - **Fallback for the rich view:** if ProseMirror misplaces the caret, use `font-size: calc(19px * var(--zoom, 1))` on `article > #write`. A theme that sets its own `#write` font-size would then beat the zoom. Record this in the README.
- **Viewport units inside the zoomed element:** `.ProseMirror { min-height: 65vh }` and the `vw` padding on `#write` may scale with the zoom. This is cosmetic only. Check it at −3 and +4.
- **Mermaid and KaTeX** measure text when they render. With CSS zoom, the whole rendered SVG scales, so a re-render shouldn't be needed. A screenshot at +4 should confirm it.
- **Chromium native Ctrl+wheel or Ctrl+= page zoom:** the handlers call `preventDefault()`, and the menu items are custom commands, not `zoomIn`/`zoomOut` roles. The smoke test still checks that `getZoomLevel()` stays 0.
- **Visible change for v1.1.8 users:** the header and sidebar shrink back to normal size on first start after the update. This is intended.
