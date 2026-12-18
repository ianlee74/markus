# Intent for #44: Line numbering is off

## Summary
In the raw (CodeMirror) editor, line numbers sit about one line too low. Line 1 shows no number and an extra number appears below the last line. Fix the alignment so each number sits on its own line. The owner also wants the same fix in the separate Dr. Skilz project.

## Type and rationale
Bug. Line numbering is an existing setting ("Show line numbers" / the Line Numbers command) that shows wrong output.

## Problem (reproduction and cause)
**Reproduce:** open any multi-line Markdown file in the raw/source view and turn on line numbers. The first line of text has no number next to it. Number 1 sits beside the second line, and one number too many hangs below the last line.

**Cause (confirmed during assessment):** `src/style.css` has `.cm-editor .cm-gutters { padding-top: 22px; }`, meant to match `.cm-editor .cm-content { padding: 22px 12px; }`. `@codemirror/view` 6.44.3 already offsets gutter markers by the content's top padding (`syncGutters` starts its gutter context at `-view.documentPadding.top`, so the first gutter element gets `margin-top` equal to the 22px). The CSS padding pushes the gutter down a second time. 22px is about 0.8 of a 27px line (16px font at 1.7 line height), so every number looks one line low. The document split in `src/raw.ts` (`Text.of(o.text.split(/\r?\n/))`) is correct: the count is right, only the position is wrong.

## Affected areas
- `src/style.css` (`.cm-editor .cm-gutters` rule)
- `src/raw.ts` (CodeMirror setup with `lineNumbers()`; no change needed)
- Dr. Skilz project (separate repo, not in this checkout)

## Acceptance
- Number 1 sits on the same line as the file's first line; the last number matches the last line of text.
- No numbers below the end of the document, except a number for a real trailing empty line.
- Stays aligned with LF and CRLF files, with wrapping on and off, at different zoom levels, and after turning line numbers off and on.
- The gutter background still fills the full height, and the top spacing still looks right.

## Open questions and how they are settled
No answers were posted on the issue. Neither blocks the fix; the spec settles them as follows, and the owner can override:
- **Dr. Skilz:** it is a separate repository, so it cannot be changed from this branch. It gets its own issue in that repo (same CSS check: look for a `padding-top` on `.cm-gutters` that duplicates `.cm-content` padding). Out of scope here.
- **Trailing newline:** a file ending with a newline has a real empty last line in CodeMirror, and it keeps its number (standard editor behaviour, matches VS Code). Not hidden.
