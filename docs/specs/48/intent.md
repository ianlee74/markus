# Intent for #48: Selection highlight

Source: the `sdlc:intent` comment on issue #48. Nobody has answered its open
questions, so this file records the defaults the spec uses. The owner can
override any of them when reviewing the spec PR.

## Summary

In the code (raw Markdown) view, selected text can't be seen on the active
row, because the row's highlight has the same color and covers it. Make the
selection clearly visible there, in the same color as in the rendered view.

## Type

Bug. Selection highlighting exists in the code view, but the app's own styling
hides it.

## Reproduction (from reading the code, not run)

1. Open a Markdown file and choose Toggle Markdown.
2. Select part of one line. No selection is visible on that row.
3. Make the same selection in the rendered view. It is visible.

## Answers to the open questions (defaults, not yet confirmed by the owner)

| Question | Decision |
| --- | --- |
| Should the active-row highlight stay? | Yes, whenever there is only a caret. It steps aside while text is selected and the editor has focus, so it can't hide or tint the selection. |
| Should an imported theme's `::selection` color also control the code view? | Yes, when the theme's rule isn't limited to the rendered view (for example `#write ::selection`). |
| How should the selection look when the editor loses focus? | The same as in the rendered view: whatever Chromium does with a native selection. |

## Acceptance

- Selecting part of a line in the code view is clearly visible on the active
  row.
- The selection color matches the rendered view in the same theme.
- A multi-line selection looks the same on the active row and other rows.
- Selected text is readable in Midnight, Sage, Paper, Graphite, Espresso and
  imported themes.
- Mouse, keyboard and select-all selections work, with line numbers and
  wrapping on or off.
- Search matches stay distinguishable.
- The rendered view's selection is unchanged.
