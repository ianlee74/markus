# 0044: Line numbering is off (#44)

**Built.** One CSS line removed: `padding-top: 22px` from `.cm-editor .cm-gutters` in `src/style.css`; `background`, `color` and `border` stay. CodeMirror 6 (`@codemirror/view` 6.44.3) already shifts gutter markers down by the content's top padding (`documentPadding.top`), so the CSS padding pushed the numbers down a second time, about 0.8 of a line. That left line 1 unnumbered and an extra number below the last line. `tests/renderer.mjs` gets an alignment test covering spec tests 1–8, using test files opened through `window.fixtures`: 5-line LF, the same in CRLF, one ending in a newline, and one with a long wrapping line.

**Decisions**
- **Remove the CSS padding, not work around it.** `src/raw.ts` was left alone: its `/\r?\n/` split already gives the right line count, and only the position was wrong. Leaving `.cm-content` padding as it is keeps the text's 22px top spacing, and CodeMirror's own offset now gives the gutter the same spacing.
- **A real trailing empty line keeps its number.** Hiding it was turned down: the line exists in the editor, and VS Code numbers it too.
- **Gutter height is safe.** `.cm-gutters` is `min-height: 100%` of the scroller, so the panel background still fills the column. A test checks this.
- **Test tolerances:** 1px at normal size, 2px at zoom +2. The test puts the line-number, wrap and zoom settings back afterwards so later tests aren't affected.
- **Themes with their own gutter padding** can still misalign. That is the theme's CSS and out of scope.

**Verified.** Before the fix the new test failed as expected ("LF line 1: number 94 vs line 72"). After it, `npm run build`, `npm run test:renderer` and `npm test` (33/33) all passed.

**Not done**
- The manual check (plan step 3: Electron, Midnight/Paper/zip themes, zoom −3/+4, top spacing) was skipped because the run was unattended.
- Dr. Skilz is a separate repository and isn't changed here. It needs its own issue: remove a `.cm-gutters` `padding-top` that repeats the `.cm-content` top padding.
