---
issue: 42
type: Bug
risk: low
files_touched:
  - src/style.css
  - tests/renderer.mjs
---

# Spec: Formatted documents look double-spaced (#42)

## Goal
The formatted view reads like a normal document:
- lines inside a paragraph, whether wrapped or joined by a hard break, are single-spaced;
- items in a list sit directly under each other;
- paragraphs, headings and lists are still clearly but modestly separated.

The change is CSS only. Markdown output does not change.

## Scope
- `src/style.css`: the `#write` line height, the `#write p` margin, the `#write code` line height, and new rules for `#write ul`, `#write ol` and `#write li`.
- `tests/renderer.mjs`: spacing checks in the rich view, plus a check that a zip theme's own line height still wins.

## Non-goals
- No line-spacing setting in Settings, and no change to `Session` or `model.ts`.
- No change to `src/rich.ts`, the Milkdown schema, or the Markdown the editor serialises.
- No tight/loose distinction based on `data-spread`. Milkdown's `data-spread` is not reliable for this. List items default to `spread: true`, and the ordered-list input rule (`1. `) creates lists with `spread: true`. A list typed in the editor would look loose while the same list opened from disk looks tight. Every list is shown tight. An item with several blocks still gets a small gap between its own blocks (see Behaviour).
- No change to the raw (CodeMirror) view (`#source` / `.cm-editor`, `16px/1.7`).
- No change to heading sizes or margins (`#write h1, h2, h3` at `style.css:347-360`), blockquote, table, fence or frontmatter styling.
- No change to list indentation. The browser's default `padding-left` stays.

## Behaviour

All rules are in `src/style.css`. Line numbers are those on this branch (v1.1.9).

### Base line height: `#write` (line 334)
```css
font: 19px/1.35 var(--serif);   /* was 19px/1.65 */
```
At 19px this is a 25.65px line box (was 31.35px). The value is unitless, so it scales with zoom and with themes that change `font-size`.

### Paragraph gap: `#write p` (lines 361-363)
```css
#write p { margin: 0.6em 0; }   /* was 0.7em 0 */
```
That is 11.4px between paragraphs. Vertical margins collapse, so a paragraph next to a heading gets the larger of the two margins, as today.

### Lists (new rules, placed straight after `#write p`)
```css
#write ul,
#write ol {
  margin: 0.6em 0;
}
#write li > p {
  margin: 0;
}
#write li > * + *,
#write li > * + p {
  margin-top: 0.3em;
}
#write li > ul,
#write li > ol {
  margin: 0;
}
```
- A list sits 0.6em from the paragraphs, headings and lists around it, the same as a paragraph gap.
- **Tight items.** The `<p>` that Milkdown puts inside each `li` has no margin, so consecutive items are exactly one line box apart.
- **Multi-block items.** An item with two paragraphs, or a paragraph and then a code fence, gets 0.3em between its blocks.
  - `#write li > * + p` is `(1,0,2)`, the same as `#write li > p`, and comes after it, so a second paragraph does get the 0.3em. `#write li > * + *` alone, at `(1,0,1)`, would lose to `li > p { margin: 0 }`.
  - `#write .fence` keeps its own `margin: 20px 0`, because `(1,1,0)` beats `(1,0,1)`.
  - **The order matters.** Keep the rules in the order shown.
- **Nested lists.** A nested list sits tight under its parent item's text with no margin. `#write li > ul` is `(1,0,2)`, which beats `#write li > * + *` at `(1,0,1)`, so the 0.3em gap does not apply to it either.
- **Specificity under themes.** `#write li > p` is `(1,0,2)`. It beats a theme's `#write p` or bare `p` margin, which is deliberate: that `<p>` is a Milkdown wrapper, not a paragraph the author wrote. A theme that styles `#write li > p` or `#write li p` itself wins, because theme CSS loads later (see Themes).

### Task items (lines 676-692)
The rules are unchanged. `li[data-item-type="task"]::before` is `position: absolute; top: 0`. With `li > p` at margin 0, the top of the `li` is the top of the first text line, so the checkbox stays aligned with the text. Today the `p` margin collapses through the `li`, which hides the misalignment.

### Code: `#write code` (lines 391-395)
Today `font: 0.85em/1.65 Consolas, monospace` gives inline code a 26.6px line box (0.85 × 19 × 1.65). That is taller than the new 25.65px line, so a line containing inline code would sit lower than its neighbours. Replace with:
```css
#write code {
  font: 0.85em Consolas, monospace;
  line-height: inherit;
}
#write pre code {
  line-height: 1.5;
}
```
- **Inline code** inherits the paragraph's unitless 1.35, giving about 21.8px, which fits inside the 25.65px line. It also follows a theme's own line height.
- **Code blocks** (`pre code`, Shiki output) stay readable at 1.5, as code usually is. They were 1.65 before.

### Headings
Unchanged. They set their own `line-height: 1.16` and margins.

### Zoom
CSS `zoom` on `article > #write` scales the computed sizes. Every value above is unitless or in `em`, so the ratios stay the same at every zoom step. The #38 tests compare paragraph heights across zoom levels, and those ratios still hold.

### Print, Export PDF and Export HTML
- **Print.** The `@media print` block (line 641) does not touch line height or margins, so print gets the same spacing. No change there.
- **Export HTML.** It copies every rule from `document.styleSheets`, so the new rules go into exported files with no code change.

### Themes
- **Built-in themes** (Midnight, Sage, Paper, Graphite, Espresso) set only colours and fonts, so they all get the new spacing.
- **Zip themes** load through a `<link>` and **Imported** themes through a `<style>`. Both are rendered in the app body (`src/app.tsx:799-812`), after the bundled `style.css` in the cascade. So:
  - a theme rule on `#write { line-height }`, `#write p { margin }` or `#write code` wins over ours (same specificity, later source);
  - a theme that sets nothing on these gets the new defaults;
  - a theme that sets `line-height` only on `body` or `html` is still overridden by the `#write` font shorthand. That is the same as today.

## Edge cases
- **Empty document.** The "Start writing…" placeholder (`.ProseMirror > p:only-child …:before`) is absolutely positioned, so it is unaffected.
- **Hard break at the end of a paragraph, or an empty paragraph.** The paragraph is one line box tall with 0.6em margins.
- **List directly after a heading** (the issue's `### Header 3` then `- …`). The margins collapse to the larger of the two. The h3's bottom margin is 0.42em of its own size (the browser default 1.17em, so about 9.3px). The list's top margin is 0.6em (11.4px). The gap is therefore 11.4px, the same as a paragraph after a heading.
- **List item that holds only a nested list** (`- \n  - child`). Milkdown inserts an empty paragraph first. The paragraph has margin 0 and the nested list margin 0, so the empty line shows once.
- **Ordered list with `1.` labels.** The browser numbers them 1–5. This is unchanged.
- **Blockquote containing a list.** The list rules apply. The blockquote margins are unchanged.
- **Table cells with paragraphs.** Not affected: GFM table cells hold inline content, not `<p>`.
- **Very long words** (`overflow-wrap: anywhere`). Unchanged.
- **Caret and click positions.** The line boxes are shorter, but ProseMirror maps coordinates from layout, so nothing in `rich.ts` changes. The #38 click-to-caret test covers this.

## Tests that prove it
All in `tests/renderer.mjs`. Run them with `npm run build && npm run test:renderer`, at zoom 0 and with the default theme (Midnight) unless a test says otherwise.

**Fixture.** The shared fixture text in `addInitScript` stays as it is: later assertions depend on it (the scan preview, "Follow the ridge", the frontmatter). Add a self-contained step instead:
1. switch to the raw view;
2. select all in `.cm-content` and `p.keyboard.insertText(...)` the issue's Markdown, plus:
   - a task list (`- [ ] todo` / `- [x] done`);
   - a paragraph with inline code (``A `b` c``);
   - a two-paragraph list item;
   - a nested list;
3. switch to the rich view and measure;
4. restore the original text the same way (or with undo) before the following steps run.

Put the step where the test is already in the raw view. Steps that come after must still pass.

1. **Base line height.** `parseFloat(lineHeight) / parseFloat(fontSize)` of `#write` is 1.35 ± 0.01.
2. **Tight bullet list.** For the 4 bullet items, consecutive `li.getBoundingClientRect().top` values differ by the `#write` line height ± 1px.
3. **Tight ordered list.** The same check for the 5 ordered items.
4. **No paragraph margin in list items.** `getComputedStyle(li > p).marginTop` and `marginBottom` are both `"0px"`.
5. **Hard breaks are single-spaced.** The paragraph with 5 hard-broken lines has a height of 5 × line height ± 2px.
6. **Blocks are still separated.** The gap between the bottom of the bullet list and the top of the ordered list is > 0 and ≤ 1em (19px). The gap between the ordered list and the following paragraph is in the same range.
7. **Task checkbox is aligned.** For each task `li`, `li.getBoundingClientRect().top` equals the top of its first `p` ± 1px. `::before` is `top: 0` on the `li`.
8. **Inline code doesn't stretch the line.** The single-line paragraph ``A `b` c`` is as tall as a plain single-line paragraph ± 1px.
9. **Nested and multi-block items.** The nested `ul` has a computed `marginTop` of `"0px"`. The second paragraph in the two-paragraph item has a `marginTop` of 0.3em (5.7px ± 0.1).
10. **Markdown unchanged.** After the round trip from raw to rich to raw with no edits, the document is not dirty, and the `.cm-content` text equals the inserted Markdown.
11. **Zip theme keeps its own line height.** Extend the existing `**/sample-*.css` route body with `#write { line-height: 1.8 }`. After the import, `lineHeight / fontSize` of `#write` is 1.8 ± 0.01.
12. **Export carries the rules.** The exported HTML (the existing `Export HTML` step) matches `/#write li > p/`.

Also run `npm test` (the unit tests). It must stay green. Nothing in it should change.

**Manual check.** Not automated; record whether it was done.
- Open the issue's Markdown in the built app with Midnight, Paper and one zip theme, at zoom −3, 0 and +4.
- In File → Print preview, lists and hard-broken lines look single-spaced.
- Task checkboxes line up with their text.

## Risks
- **Imported themes that relied on our base.** A Typora-style theme that sets no line height of its own now gets 1.35 instead of 1.65. That is the point of the fix, but it changes how those themes look.
- **Themes styling `li p` without `#write`.** A rule like `li p { margin: … }` is `(0,0,2)`. It loses to our `#write li > p` `(1,0,2)`, so such a theme's list spacing is overridden. This is accepted: the `<p>` is a Milkdown artifact.
- **Loose lists look tight.** Markdown written as a loose list (blank lines between items) now shows as tight. The saved file keeps its blank lines, because only CSS changes. This was chosen over `data-spread` styling, which is inconsistent for lists typed in the editor (see Non-goals).
- **Taste.** 1.35 and 0.6em are defaults the owner did not set (see the open questions in `intent.md`). They are one-line changes if the owner wants tighter or looser spacing.
- **Test fixture swap.** Replacing the document text mid-test could leak into later steps if the restore is missed. Restoring it and re-running the whole file guards against this.
