# Plan: Formatted documents look double-spaced (#42)

1. **Confirm the list markup.**
   - Run `npm run build && npm run test:renderer` once to get a baseline.
   - In a scratch Playwright session or a debug `console.log`, open the issue's Markdown in the rich view. Check that each `li` holds a `<p>` and that task items carry `data-item-type="task"`. Milkdown 7.25 does this (`preset-commonmark` list_item `toDOM`, `preset-gfm` task item).
   - **Check:** the markup matches what `spec.md` assumes. If it doesn't, adjust the selectors in step 3 and note it in the commit.

2. **Lower the base line height and the paragraph gap.** In `src/style.css`:
   - `#write` (line 334): change `font: 19px/1.65` to `19px/1.35`.
   - `#write p` (lines 361-363): change `margin: 0.7em 0` to `0.6em 0`.
   - **Check:** run `npm run build`. Then `npm run test:renderer`: the #38 zoom and click tests still pass.

3. **Add the list rules.** In `src/style.css`, add these straight after `#write p`:
   - `#write ul, #write ol { margin: 0.6em 0 }`
   - `#write li > p { margin: 0 }`
   - `#write li > * + *, #write li > * + p { margin-top: 0.3em }`
   - `#write li > ul, #write li > ol { margin: 0 }`

   Keep them in exactly this order. Specificity ties are decided by source order (see `spec.md`, Lists).

   Leave the task-item rules (lines 676-692) as they are.
   - **Check:** the issue's Markdown shows lists one line per item, and the task checkboxes line up with their text.

4. **Fix the code line height.** In `src/style.css`, replace `#write code` (lines 391-395):
   - `#write code` becomes `font: 0.85em Consolas, monospace; line-height: inherit;`;
   - add `#write pre code { line-height: 1.5 }`.
   - **Check:** a line with inline code is as tall as a plain line, and code blocks are not cramped.

5. **Add the renderer tests.** In `tests/renderer.mjs`:
   - add the self-contained spacing step from spec tests 1–10. Put it where the test is already in the raw view: insert the Markdown, switch to rich, measure, switch back and restore the text;
   - extend the `**/sample-*.css` route body with `#write { line-height: 1.8 }` and add spec test 11;
   - add the `/#write li > p/` match to the existing Export HTML assertions (spec test 12).
   - **Check:** `npm run build && npm run test:renderer` passes end to end, including every step after the new one. `npm test` stays green.

6. **Manual check** (spec, "Manual check").
   - Open the issue's Markdown in the built app (`npm start`) with Midnight, Paper and a zip theme, at zoom −3, 0 and +4.
   - Look at File → Print preview.
   - **Check:** lists and hard-broken lines look single-spaced, and headings and paragraphs are still clearly separated. Record in the PR whether this was done.
