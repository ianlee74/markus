# Design for #48: Selection highlight

No new screens, controls or labels. Only the look of selected text in the code
view changes. The rendered view stays as it is.

## States of the code view

| State | Active row | Selected text |
| --- | --- | --- |
| Caret only | Highlighted, as now | None |
| Text selected, editor focused | No row highlight | Same color as in the rendered view, on every row |
| Search box focused | The current match's row is highlighted, as now | Not painted; all matches keep their yellow mark |
| Another window active | Highlighted | The system's inactive selection color, over the row |

## Visible side effects

- The selection follows the text, as in the rendered view. It no longer fills
  the rest of the row, and blank lines show little or no selection.
- The caret is the system's own, in the theme's accent color.

## Colors

- Built-in themes: the system's selection color, in both views.
- Imported themes: the theme's `::selection` color in both views, unless the
  theme limits that rule to the rendered view (`#write`).

## User docs

No change. The README doesn't describe the selection or the active row.
