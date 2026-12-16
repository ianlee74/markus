# Design: Add templates (#40)

## File menu
The File menu is the in-app menu button on Windows and the File menu in the menu bar on macOS. Two new entries are added. Everything else keeps its current label, order and shortcut.

```
New                         Ctrl+N
New from Template         ▸
Open File…                  Ctrl+O
Open Folder…                Ctrl+Shift+O
Close Folder
Show Hidden Files
──────────
Save                        Ctrl+S
Save As…                    Ctrl+Shift+S
Save As Template…
Discard Changes
Close Document              Ctrl+W
──────────
Export HTML
…
```

### New from Template submenu
| State | Items |
| --- | --- |
| Templates present | One item per template, named after the file without its extension and sorted by name (for example **AI Skill File** and **Dev Journal**), then a separator, then **Open Templates Folder** |
| Two files share a name | Both show their full file names, for example **Notes.md** and **Notes.txt** |
| Folder empty | **No templates** (disabled), then a separator, then **Open Templates Folder** |

Clicking a template opens a new draft titled **Untitled N**. The unsaved dot shows and the placeholders are already filled in. The sidebar and full screen behave as they do for **New**.

## Save as template dialog
This is the existing in-app dialog (`.confirm`) with a text field added.

```
┌──────────────────────────────────────────┐
│ Save as template                         │
│                                          │
│ Template name                            │
│ [ Trail planner                       ]  │
│ (error line, shown only when invalid)    │
│                                 Cancel  Save │
└──────────────────────────────────────────┘
```
- The field is filled in with the document's file name without its extension. For Untitled and What's New drafts it starts empty. The text is selected and the field has focus.
- **Save** is the primary button. Enter does the same as Save, and Escape or a click outside does the same as **Cancel**.
- An invalid name shows the error under the field, and the dialog stays open:
  - `Template names can't be empty, start or end with a dot, or contain \ / : * ? " < > |.`
  - `Template names can be at most 100 characters.`
  - `That name is reserved by Windows.` for `CON`, `NUL`, `COM1` and similar names
- The error clears as soon as the user types.

### Replace prompt
This is the existing confirm dialog with no text field:
- Title: **Replace template "‹name›"?**
- Detail: `The existing template will be overwritten.`
- Buttons: **Cancel** and **Replace** (danger)

Cancel returns to the editor without saving. It does not reopen the name dialog.

### After saving
- There is no toast. The template appears in **New from Template** the next time the menu opens.
- The current document's title, dirty dot and path don't change.

## Errors
Failures appear in the existing notice bar under the title bar, with **Dismiss**:
- `Unknown template.` appears when a template was removed after the menu opened.
- `Please open a UTF-8 text file.` appears for a binary template.
- A write error from the file system appears as the system's own message.

## User docs (README.md)
Add this section after "Working with documents":

> ### Document templates
>
> Choose **File → New from Template** to start a new document from a template. **New** (Ctrl+N / ⌘N) still opens a blank document. A document made from a template is a new Untitled draft, so saving it asks where to put it and never changes the template.
>
> Markus keeps document templates as ordinary `.md`, `.markdown` or `.txt` files in the `templates` folder of its application data directory. **File → New from Template → Open Templates Folder** opens it. Any file you put there appears in the menu, named after the file. The first time you run Markus, it adds **Dev Journal** and **AI Skill File**. You can edit or delete them, and a deleted one doesn't come back.
>
> Choose **File → Save As Template…** to save the current document as a template under a name you choose. If a template with that name already exists, Markus asks before replacing it. The document you are editing stays as it is.
>
> These placeholders are replaced, in local time, when a document is created from a template:
>
> | Placeholder | Example |
> | --- | --- |
> | `{{current date}}` | 2026-12-16 |
> | `{{current local time}}` | 14:05 |
> | `{{current datetime}}` | 2026-12-16 14:05 |
>
> Any other text in braces stays as written.

Also change "Typora templates" on README line 44 to "Typora themes", so that "templates" only means document templates.
