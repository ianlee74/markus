# Intent: Formatted documents look double-spaced (#42)

## Summary
In the formatted (rich/WYSIWYG) view, all text looks double-spaced. List items, hard-broken lines and headings have too much space between them. The owner wants the view to look like a normal word-processor document.

## Type and rationale
Bug. The formatted view already exists, and the owner says its spacing looks wrong.

## Reproduction
Open a file in the formatted view that holds the Markdown from the issue:
- H1–H3;
- a 4-item bullet list;
- a 5-item `1.` list;
- 5 lines that end in two spaces (hard breaks).

Every line has roughly a blank line's worth of space above it.

## Cause (confirmed against the code on this branch)
- `src/style.css:334`: `#write { font: 19px/1.65 var(--serif) }`. A 1.65 line height at 19px makes lines joined by a hard break (`<br>`) and wrapped lines look nearly double-spaced.
- `src/style.css:361-363`: `#write p { margin: 0.7em 0 }` applies to every paragraph. Milkdown's commonmark list item renders as `<li data-list-type data-label data-spread>` and wraps its text in a `<p>`, so each `li` gets a paragraph gap on top of the line height.
- No rule exists for `#write ul`, `ol` or `li`. The only list rules are for task items (`src/style.css:676-692`).
- `src/style.css:347-353`: heading margins (`1.05em 0 0.42em`) add to the airy look but are probably fine.

## Acceptance (from the intent comment)
- Lines joined by a hard break and wrapped lines in a paragraph look single-spaced, like a typical document (line height about 1.3–1.5).
- Items in tight lists sit directly under each other with no paragraph gap. Loose lists may keep a small gap.
- Paragraphs, headings and lists still have clear but modest separation.
- Markdown output is unchanged. This is styling only.
- Built-in themes, imported themes, zoom and print still look right.

## Open questions: defaults assumed, not answered by the owner
The intent comment asked three questions that have no answer yet. The assessment judged that they don't block the build, so the spec uses these defaults. The owner can change them in review.
1. **How tight?** Assumed: in between. Line height **1.35** (Word's 1.15 is too cramped for a 19px serif) and a paragraph gap of **0.6em**, down from 0.7em.
2. **User setting or fixed default?** Assumed: **a fixed default with no new setting.**
3. **Do imported themes keep their own line height?** Assumed: **yes.** A zip or imported theme that sets `#write { line-height }` or `#write p { … }` still wins, because theme CSS loads after `style.css` with the same specificity. The tight-list rule (`#write li > p { margin: 0 }`) applies under themes too: the `<p>` inside each `li` is a Milkdown artifact, not something the theme asked for. A theme that styles `#write li > p` or `#write li p` itself still wins by source order.
