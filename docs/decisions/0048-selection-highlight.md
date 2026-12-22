# 0048: Selection highlight (#48)

**Built.** Selected text in the code view is visible on the active row, in the same color as in the rendered view. The cause: `minimalSetup` includes `drawSelection()`, which draws the selection in a layer behind the text, and the opaque active row (`--sel`) covered it. `src/raw.ts` now lists the parts of `minimalSetup` without `drawSelection()`, and sets a `has-selection` class while the main selection is non-empty. `src/style.css` clears the active row in a focused editor with that class. `src/highlight.ts` has a comment change only.

**Decisions**
- **Use the browser's native selection, not a new color.** The row would still cover CodeMirror's layer whatever its color, and `--sel` was never the rendered view's color. No `::selection` rule was added, so the built-in themes use the system color in both views.
- **The active row steps aside while text is selected.** Removing `drawSelection()` alone was turned down: selection colors can be translucent or close to `--sel`, so the row could tint or hide them.
- **Only while the editor has focus.** During search the focus is in the search box, and the active row is the only sign of the current match's line, so it stays.
- **An imported theme's plain `::selection` rule colors both views.** A rule limited to `#write` doesn't reach the code view; rewriting theme selectors was out of scope.
- **Accepted side effects.** The selection follows the text instead of filling the row, blank lines show little or none, and the caret is the system's own in `--accent`. Later additions to `minimalSetup` won't arrive automatically.
- **Tests compare painted pixels.** Computed styles would miss a covered selection. Comparing the two views at run time avoids hard-coding colors that depend on the OS.
- **Departure from the spec:** the `editorAttributes.compute` callback has an explicit `Record<string, string>` return type, because the spec's snippet failed strict type-checking.

The spec's defaults (row highlight, imported themes, unfocused look) were not confirmed by the owner in the intent file.

**Verified (Windows).** The new block in `tests/renderer.mjs` failed before the fix ("Midnight: selection has the row's color 48,62,102"). After it, `npm run build`, `npm test` (42/42), `npm run test:renderer` and `npm run test:desktop` passed.

**Not done**
- The manual look in the running app was skipped because the run was unattended. Drag and Shift+arrow selections, wrapping, line numbers with a selection, and switching windows have no new tests.
- Not run on macOS; that is left to CI.
