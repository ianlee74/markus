# 0042: Formatted documents look double-spaced (#42)

**Built.** CSS only, in `src/style.css`; Markdown output is unchanged. `#write` line height drops from 1.65 to 1.35 and the paragraph gap from 0.7em to 0.6em. New list rules: `ul`/`ol` get 0.6em margins, the `<p>` Milkdown wraps around each item's text gets no margin, an item's later blocks get 0.3em above them, and nested lists get none. Inline code inherits the line height; `pre code` uses 1.5. Task-item rules are untouched. `tests/renderer.mjs` covers spec tests 1–12.

**Decisions**
- **1.35 and 0.6em as a fixed default, no setting.** Word's 1.15 is cramped for a 19px serif. The owner never answered the open questions, so these are the spec's assumed defaults; each is a one-line change.
- **Every list shown tight.** Styling by Milkdown's `data-spread` was rejected: lists typed in the editor default to `spread: true`, so they would look loose while the same list from disk looks tight. Loose Markdown keeps its blank lines on save.
- **`#write li > p { margin: 0 }` overrides theme paragraph margins.** That `<p>` is a Milkdown artifact. Rule order matters: `li > * + p` follows `li > p` at equal specificity so a second paragraph still gets 0.3em.
- **Themes keep their own line height.** Zip and imported theme CSS loads after `style.css`, so `#write { line-height }` in a theme still wins (tested with 1.8).
- **Inline code inherits line height** so its 0.85em × 1.65 box no longer pushes its line taller than its neighbours.

**Departures from the spec**
- The test Markdown opens as its own fixture file (`/Trips/Spacing.md`) instead of being pasted over the shared document and restored, avoiding the leak risk the spec flagged.
- Test 4 checks only `li > p:first-child`; the literal `li > p` contradicts test 9's 0.3em second paragraph.
- Test 10 goes rich → raw and compares `.cm-line` texts, because CodeMirror's `innerText` doubles blank lines.

**Not verified.** The plan's baseline run before editing and the manual check (Midnight, Paper and a zip theme at zoom −3/0/+4, plus print preview) were not done.
