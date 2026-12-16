# Design: Fix Zoom (#38)

No new controls or labels. The change is in what grows when the user zooms.

## Screens and states

| Area | Zoom In / Out / Reset |
| --- | --- |
| Document, rich view (`#write`): text, headings, images, Mermaid, math, code blocks, frontmatter card, task checkboxes | Scales by 1.2 per step, from about 58% (−3) to about 207% (+4). The column keeps its width as a share of the window, and text reflows. |
| Document, raw view (`#source`): text and line-number gutter | Scales by the same factor. |
| Title bar (`header`): menu, sidebar toggle, filename, Update pill, Save, Discard, Toggle Markdown, Full Screen, Settings, window buttons | Unchanged |
| Sidebar (`aside`): search bar, match summary, file list, row buttons | Unchanged |
| Find bar shown above the document when there's no sidebar, conflict notice, error notice | Unchanged |
| Empty-state buttons (Open file, Open folder, New) | Unchanged |
| Settings page | Unchanged. Zoom shortcuts still work there and change the document zoom, which shows on return to the editor. |
| Confirm dialogs | Unchanged |
| Print, Export PDF, Export HTML | Always at 100% |

## Pointer behaviour
- **Ctrl+wheel (⌘+wheel on macOS) over the document:** zooms in or out.
- **The same gesture over the title bar, sidebar, find bar or Settings:** does nothing. It neither zooms nor scrolls.

## Labels
The labels are unchanged. The View menu still shows Zoom In (Ctrl+=), Zoom Out (Ctrl+-) and Reset Zoom (Ctrl+0), and the same items with ⌘ on macOS.

## User docs (README.md)
Shortcut table rows:

| Action | Windows | macOS |
| --- | --- | --- |
| Zoom in | Ctrl+= or Ctrl+wheel up over the document | ⌘= or ⌘+wheel up over the document |
| Zoom out | Ctrl+- or Ctrl+wheel down over the document | ⌘- or ⌘+wheel down over the document |
| Reset zoom | Ctrl+0 | ⌘0 |

Replace "Markus remembers the zoom level between sessions." with:

> Zoom changes the size of the document only; the title bar, sidebar and Settings stay the same size. Printing and exporting always use 100%. Markus remembers the zoom level between sessions.
