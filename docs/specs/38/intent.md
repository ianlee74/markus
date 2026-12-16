# Intent: Fix Zoom (#38)

## Summary
Zoom, added in #34, should scale only the document area. Today it scales the whole window, so the title bar (`header`) and the sidebar (`aside`) grow too.

## Type and rationale
Bug. Zoom already exists, but it scales more than the owner intended. In the owner's words, it "went a little overboard".

## Reproduction
1. Open Markus with a folder so the sidebar shows.
2. Press Ctrl/⌘+=, use Ctrl/⌘+wheel, or pick View → Zoom In.
3. The header, the sidebar and the document all grow together. The zoom is saved in the session, so the oversized UI also comes back after a restart.

## Cause
This branch is v1.1.8. The code here is the newer code the triage describes, not the older code that the intent comment's "likely cause" section was written against. Every zoom path ends in Electron page zoom:
- `src/app.tsx`, `zoom(level)`: sets `s.zoom = clampZoom(level)`, then calls `call("zoom", s.zoom)`.
- `desktop/main.ts`, `case "zoom"`: runs `win.webContents.setZoomLevel(clampZoom(a))`. This is an absolute level from −3 to +4, and it scales the whole renderer.
- `start()` restores the saved level with `call("zoom", s.zoom)`.
- A Ctrl/⌘+wheel listener on `window` zooms wherever the pointer is.

## Agreed intent
- Zoom In, Zoom Out and Reset Zoom change only the document area: `#write` in the rich view and `#source` in the raw view. The header, sidebar, file list and window controls stay the same size.
- Electron page zoom always stays at 0. A non-zero page zoom left over from older sessions is cleared.
- Cursor placement, selection and clicks stay accurate at every zoom level.

## Open questions and the defaults this spec picks
Nobody answered the intent comment's open questions in the thread. The spec therefore picks the defaults suggested in the assessment. The owner can override any of them in PR review.

| Question | Default chosen |
| --- | --- |
| Scale only the text, or the whole document area? | The whole document area. Text, images, Mermaid diagrams, math, frontmatter, code blocks, fixed-px padding and the CodeMirror gutter all scale. The column width stays a share of the window, so text reflows instead of overflowing. |
| Zoom the Settings page, find bar and notices inside `<main>`? | No. Settings, the find bar (`.bar`), notices (`.notice`), the empty-state `footer` and confirm dialogs stay at normal size. |
| Should Ctrl/⌘+wheel zoom only over the document? | Yes. It zooms only when the pointer is over `article`. Elsewhere it does nothing: no zoom and no scroll. |
| Keep the −3..+4 steps, or use percentages? Show the level? | Keep the integer steps −3..+4, with a scale of 1.2^step (about 58% to 207%). This matches what users saw before, and saved values need no migration. No level indicator is added. |
| Should exports use 100%? | Yes. Print, Export PDF and Export HTML always render at 100%. |
| Should rich and raw views share one zoom? | Yes, through the single `Session.zoom`, as today. |
