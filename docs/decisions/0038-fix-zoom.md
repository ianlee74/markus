# 0038: Fix Zoom — scale the document only (#38)

**Built.** Zoom In/Out/Reset and Ctrl/⌘+wheel now scale only the document (`#write` in the rich view, `#source` in the raw view). The title bar, sidebar, Settings, find bar, notices, empty-state buttons and dialogs stay at normal size. Print, Export PDF and Export HTML always render at 100%.

**Decisions**
- **CSS `zoom` instead of Electron page zoom.** `<article>` carries `--zoom` from `zoomScale(z) = 1.2 ** clampZoom(z)` (`src/model.ts`), and `style.css` applies `zoom: var(--zoom, 1)` to `article > #write` and `article > #source`. The `case "zoom"` IPC handler is gone, and `did-finish-load` resets page zoom to 0 to clear any level saved by v1.1.8.
- **Keep the integer steps −3..+4 at 1.2 per step.** This is the factor Chromium uses, so each step looks as it did before and saved sessions need no migration. A percentage scale and an on-screen level indicator were left out.
- **Scale the whole document area, not just the text.** Images, Mermaid, math, code blocks, frontmatter and the CodeMirror gutter all scale. The column stays a share of the window, so text reflows.
- **Ctrl/⌘+wheel zooms only over `article` and only when Settings is closed.** Elsewhere the gesture is swallowed (no page zoom, no scroll) rather than passed through.
- **Settings stays unscaled.** Zoom shortcuts still change `s.zoom` there, and the change shows on return to the editor.
- **One zoom for both views**, via the existing `Session.zoom`.
- **Exports at 100%.** `--zoom` sits on `article`, outside the cloned `#write`, so exported HTML has no zoom. The `@media print` block forces `zoom: 1`.

**Departure from the spec.** CSS zoom multiplies the 640px floor of the #19 column `max-width` but not its percentages, so at +2/+4 the column filled the article. `article > #write` now uses `max(75%, min(100%, calc(640px / var(--zoom, 1))))`, and print sets `max-width: none` there to keep full width.

**Rejected alternatives**
- Electron `setZoomLevel` (the old approach): it scales the whole renderer, which was the bug.
- `font-size: calc(Npx * var(--zoom))`: the spec's fallback if CSS zoom misplaced the caret. It wasn't needed, since click-to-caret tests pass at +4 and −3 in both views. It would also have lost to themes that set their own `#write` font-size, and it wouldn't scale the gutter or the padding.

**Not verified.** The manual check at +4/−3 of Mermaid, math, a zip theme, Print preview and Export PDF in the real app was not run.
