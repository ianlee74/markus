# Plan for #44: Line numbering is off

1. **Write the failing alignment test.** In `tests/renderer.mjs`, add fixtures (5-line LF, same in CRLF, one ending in `\n`, one with a long line) to `window.fixtures`, open each, switch to raw, turn line numbers on, and assert spec tests 1–8. Locate number elements with `.cm-lineNumbers .cm-gutterElement` whose text is a number (CodeMirror keeps a hidden spacer element; skip elements with `visibility: hidden` or no text). Close the fixtures afterwards and restore the line-number and wrap settings.
   *Check:* `npm run build && npm run test:renderer` fails on test 1 (number 1 about 22px below the first line).

2. **Fix the CSS.** In `src/style.css`, delete `padding-top: 22px;` from `.cm-editor .cm-gutters`, leaving `background`, `color` and `border`.
   *Check:* `npm run build && npm run test:renderer` passes all new and existing tests; `npm test` passes.

3. **Manual check.** `npm start`, open a multi-line file, raw view, line numbers on: number 1 beside the first line, last number beside the last line, gutter background full height, top spacing unchanged. Repeat with wrap on, zoom −3 and +4, a CRLF file, and the Midnight, Paper and one zip theme.
   *Check:* visual; note anything that is off in the decision record.

4. **Follow-up for Dr. Skilz.** Note in the PR description that the Dr. Skilz project needs the same fix (remove a gutter `padding-top` that duplicates `.cm-content` top padding) in its own issue. No file change here.
