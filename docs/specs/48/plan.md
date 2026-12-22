# Plan for #48: Selection highlight

1. **Write the failing test.**
   - File: `tests/renderer.mjs`.
   - Add the clean-page block and the color helper from spec.md › Tests that
     prove it, with cases 1–7.
   - Check: `npm ci`, `npm run build`, then `npm run test:renderer`. Case 1
     must fail because the selection has the row's color. If it passes, the
     helper isn't measuring the right pixels, so fix it before going on.

2. **Use the native selection in the code view.**
   - Files: `src/raw.ts`, `src/highlight.ts` (comment only).
   - Replace `minimalSetup` with `highlightSpecialChars()`, `history()` and the
     default and history keymaps, in the same position.
   - Add the `has-selection` class through `EditorView.editorAttributes`.
   - Check: `npm run build` type-checks. In the code view no
     `.cm-selectionLayer` or `.cm-cursorLayer` element exists.

3. **Update the styles.**
   - File: `src/style.css`.
   - Remove the `.cm-selectionBackground` selector and the `.cm-cursor` rule.
   - Add the rule that clears the active row in a focused editor with a
     selection.
   - Check: `npm run build` and `npm run test:renderer` pass, all seven cases
     included.

4. **Run everything and look at it.**
   - Files: none.
   - Check: `npm test` and `npm run test:desktop` pass.
   - If a person is available, run `npm start` and check in Midnight and Paper:
     - drag, Shift+arrow and select-all selections
     - wrapping and line numbers on and off
     - the caret's color
     - stepping through search matches
     - switching to another window with text selected
   - If this can't be done, say so in the pull request.
