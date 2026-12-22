---
issue: 48
type: Bug
risk: low
files_touched:
  - src/raw.ts
  - src/style.css
  - src/highlight.ts
  - tests/renderer.mjs
---

# Spec for #48: Selection highlight

## Goal

Selected text in the code view is always visible, and has the same color as
selected text in the rendered view.

## Cause

Found by reading the code and CodeMirror 6 (`@codemirror/view` 6.44.3). The
app was not run.

- `src/style.css` gives `.cm-activeLine` and the focused
  `.cm-selectionBackground` the same opaque `var(--sel)`.
- `minimalSetup` in `src/raw.ts` includes `drawSelection()`. It makes the
  native selection transparent and draws its own in a layer behind the text.
  The opaque active row covers that layer, so a new selection color alone
  would not fix the bug.
- CodeMirror's own focused-selection rule (`#d7d4f0`) is more specific than the
  app's, so other selected rows most likely don't use `--sel` either.
- The rendered view has no `::selection` rule. It uses the browser's native
  color unless an imported theme sets one. `--sel` is not that color.

## Scope

- The code view uses the browser's native selection, like the rendered view.
- The active-row highlight is turned off while the focused code view has a
  non-empty selection.
- A regression test in `tests/renderer.mjs`.

## Non-goals

- Changing the rendered view's selection, or adding a selection color to the
  built-in themes.
- Changing `--sel`, or anything else that uses it (sidebar, buttons, settings).
- Changing the search-match colors.
- Applying an imported `#write ::selection` rule to the code view. Rewriting
  theme selectors is out of scope.
- Multiple cursors. They are not enabled today.

## Behaviour

### `src/raw.ts`

- Replace `minimalSetup` with its parts, leaving out `drawSelection()`:
  - `highlightSpecialChars()` from `@codemirror/view`
  - `history()` and `keymap.of([...defaultKeymap, ...historyKeymap])` from
    `@codemirror/commands`
- Keep them at `minimalSetup`'s position, before `indentWithTab`, so key
  precedence doesn't change.
- Leave out `minimalSetup`'s fallback `defaultHighlightStyle` too. CodeMirror
  ignores it whenever a non-fallback highlighter exists, and
  `markdownHighlight` is one.
- `EditorView` can still be imported from `codemirror`, so `package.json` and
  the lock file don't change.
- Add a class to the editor while the main selection is non-empty:

  ```ts
  EditorView.editorAttributes.compute(["selection"], (state) =>
    state.selection.main.empty ? {} : { class: "has-selection" },
  )
  ```

- `highlightActiveLine()` stays.

### `src/style.css`

- `.cm-editor .cm-activeLine { background: var(--sel) }` stays, without the
  `.cm-selectionBackground` selector.
- Add
  `.cm-editor.cm-focused.has-selection .cm-activeLine { background: transparent }`.
- Remove `.cm-editor .cm-cursor`, because CodeMirror no longer draws the
  caret. The existing `caret-color: var(--accent)` on `.cm-content` now colors
  the native caret. `drawSelection()` was overriding it with `transparent`.
- Add no `::selection` rule.

### `src/highlight.ts`

- Comment only: it says the highlighter replaces `minimalSetup`'s
  `defaultHighlightStyle`. Reword it to say why Markus defines its own style,
  without mentioning `minimalSetup`.

### Why the active row steps aside

Native selection paints over the row, so removing `drawSelection()` alone
would already make it visible. Two problems would remain:

- Chromium can make selection colors partly transparent, so the row's color
  could show through. The selection would then differ from the rendered view,
  and between the rows of one selection.
- On some systems the native color may be close to `--sel` (for example a dark
  blue on Midnight), which would bring back the original bug in a milder form.

The rule needs `.cm-focused` because of search. **Find** moves the selection to
the current match while the search box has focus. No selection is painted in the
code view then, and every match has the same `.found` color, so the active row
is the only sign of which line holds the current match. It must stay.

## Edge cases

| Case | Expected |
| --- | --- |
| Caret only, no selection | The active row is highlighted, as now. |
| Selection made, then collapsed | The row highlight goes away, then returns on the caret's row. |
| Multi-line selection or select all | Same color on every row, no row highlight. |
| Selected blank lines and space after a line's end | Native behaviour, as in the rendered view: little or nothing is painted there. Today's drawn selection fills the full width, so this is a visible change. |
| Wrapped lines | Every selected visual row is painted. |
| Line numbers on | The gutter is not painted as selected. |
| Search box focused | The current match's row stays highlighted and `.found` marks are unchanged. |
| Selection covering a `.found` mark, editor focused | The selection paints over the mark. |
| Another window is active | The native inactive selection color shows over the row highlight, and stays visible. |
| Imported theme with a plain `::selection` rule | Both views use it. |
| Imported theme with only `#write ::selection` | The code view keeps the native color. |
| Zoomed document | The selection follows the text at every zoom level. |
| Undo, redo, Tab, copy, cut and paste | Unchanged. |

## Tests that prove it

Add one block to `tests/renderer.mjs`, on its own clean page like the #40 and
#46 blocks. Use a document with several one-line paragraphs, each containing a
long distinct word, and no trailing newline.

A helper finds the color painted behind a word: take a `page.screenshot`
clipped to the word's `Range` rectangle, decode it on a canvas inside the page,
and return the most common pixel color. This needs no new dependency. Computed
styles alone would not catch a covered selection. Compare colors with a
tolerance of 2 per channel.

1. **Visible on the active row.** In the code view, record the word's
   background with only a caret on its row. Double-click the word. The color
   must change, and must not be `--sel`. This fails before the fix.
2. **Same as the rendered view.** Double-click the same word in the rendered
   view. Its color equals the one from test 1. Run tests 1 and 2 in all five
   built-in themes.
3. **Same on every row.** Select all in the code view. A word on the last row
   (the active one) and a word on an earlier row have the same color.
4. **The row highlight returns.** Collapse the selection. The active row's
   computed background is `--sel` again.
5. **Search.** Search for a word with the search box focused. `.found` exists,
   and the current match's row still has the `--sel` background.
6. **Imported theme.** Serve a stub theme that contains
   `::selection { background: rgb(200, 40, 40) }`. Both views show the same
   selection color, and it differs from the native one.
7. **Caret.** The computed `caret-color` of `.cm-content` is the theme's
   `--accent`, not transparent.

The existing suites (`npm test`, `npm run test:renderer`,
`npm run test:desktop`) must stay green. They already cover undo, typing,
search and clicking under zoom in the code view. CI runs them on Windows and
macOS, which have different native selection colors.

## Risks

- **The selection's shape changes.** It follows the text and no longer fills
  the full row width. This matches the rendered view, but looks different from
  before.
- **The caret becomes the native one.** Its width and blinking follow the
  system. Test 7 guards its color.
- **Native colors depend on the OS.** Comparing the two views at run time
  avoids hard-coded colors in the tests.
- **Pixel tests can be fragile.** Using the most common color inside a long
  word's box avoids most effects of text smoothing.
- **`minimalSetup` is spelled out by hand,** so later additions to it won't
  arrive automatically. It is a short list, and each part is in use.
