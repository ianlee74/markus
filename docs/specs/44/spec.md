---
issue: 44
type: Bug
risk: low
files_touched:
  - src/style.css
  - tests/renderer.mjs
---

# Spec for #44: Line numbering is off

## Goal
In the raw (source) view with line numbers on, each line number sits level with the line it numbers: 1 beside the first line, N beside the last.

## Scope
- Remove `padding-top: 22px` from the `.cm-editor .cm-gutters` rule in `src/style.css`. Keep `background: var(--panel)`, `color: var(--muted)` and `border: 0`.
- Add a renderer test in `tests/renderer.mjs` that checks gutter/line alignment.

## Non-goals
- No change to `src/raw.ts`: the document split and the `numbers` compartment are correct.
- No change to `.cm-editor .cm-content` padding (the 22px top/bottom spacing of the text stays).
- Not hiding the number on a real trailing empty line (a file ending in `\n`). That line exists in the editor and keeps its number.
- The Dr. Skilz project: a separate repository. It needs the same check and fix in its own issue; this branch cannot change it.
- No new settings, labels or menu items, so no design.md and no user-doc change.

## Behaviour
- With "Show line numbers" on, the first `.cm-lineNumbers .cm-gutterElement` that shows `1` has the same vertical position (top within 1px) as the first `.cm-line`. The same holds for every visible line number and its line.
- The number of numbered gutter elements equals the number of document lines (`view.state.doc.lines`); no number appears below the last line.
- The gutter still runs the full height of the editor with the panel background (CodeMirror's `.cm-gutters` is `min-height: 100%` of the scroller, so removing the padding does not shorten it).
- The text keeps its 22px top spacing; the gutter's first number now starts 22px down too, through CodeMirror's own offset.

## Edge cases
- **CRLF files:** split by `/\r?\n/`, so the line count and alignment are the same as LF.
- **Trailing newline:** the empty last line is numbered; no number beyond it.
- **Word wrap on:** a wrapped line takes several visual rows; its number sits on the first row and the next number on the next document line.
- **Zoom (#38):** zoom is CSS `zoom` on `#source`, which scales the gutter and content together, so alignment holds at any zoom step.
- **Toggling line numbers off and on** (Line Numbers command / setting): the gutter is rebuilt through the compartment and is aligned again.
- **Zip and imported themes:** themes load after `style.css`. A theme that sets its own gutter padding could still misalign, which is the theme's own CSS and out of scope.
- **Empty document:** one line, numbered 1, level with the caret line.

## Tests that prove it
Added to `tests/renderer.mjs`, in the raw view, using a fixture file opened through `window.fixtures` (as the #42 tests do) so the shared document is not changed:

1. **First line aligned:** open a 5-line LF fixture, switch to raw, turn line numbers on. The gutter element with text `1` has `getBoundingClientRect().top` within 1px of the first `.cm-line`'s top.
2. **Every line aligned, none extra:** for each `.cm-line`, the gutter element with the matching number has a top within 1px of it; the count of numbered gutter elements equals the count of `.cm-line` elements; the last number equals that count.
3. **CRLF:** the same fixture with `\r\n` line endings gives the same count and alignment.
4. **Trailing newline:** a fixture ending in `\n` shows one more numbered line (empty), and the last number equals the `.cm-line` count.
5. **Wrap on:** with word wrap on and a fixture line long enough to wrap, each number's top still matches the top of its `.cm-line`.
6. **Zoom:** at zoom +2, test 1 still holds (compare with tolerance scaled by zoom, ≤ 2px).
7. **Toggle:** turn line numbers off (no `.cm-lineNumbers` in the DOM), then on again; test 1 still holds.
8. **Gutter height:** the `.cm-gutters` element's height is at least the `.cm-scroller`'s client height for a short document, so the panel background fills the column.

Existing renderer and node tests keep passing (`npm test`, `npm run test:renderer`).

## Risks
- **Low.** One CSS declaration removed. The main risk is a different CodeMirror version that stops offsetting gutters by `documentPadding.top`; the alignment test would catch that on an upgrade.
- Themes with their own gutter CSS can still misalign; not covered here.
- Dr. Skilz stays broken until its own issue is fixed.
