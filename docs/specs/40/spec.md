---
issue: 40
type: Feature
risk: medium
files_touched:
  - desktop/templates.ts
  - desktop/main.ts
  - src/model.ts
  - src/app.tsx
  - src/confirm.tsx
  - src/style.css
  - tests/templates.test.mjs
  - tests/renderer.mjs
  - tests/smoke.mjs
  - README.md
---

# Spec: Add templates (#40)

## Goal
Let users start a new document from a template. Templates are plain Markdown or text files in `userData/templates`. Markus seeds that folder with **Dev Journal** and **AI Skill File** the first time it runs. Users add templates by dropping files into the folder or with **File > Save As Template…**. A few date and time placeholders are filled in when the document is created.

The answers to the intent's open questions are the spec defaults recorded in `intent.md`, because the owner has not answered them on the issue.

## Scope
- A new `desktop/templates.ts` that seeds, lists, reads and saves templates and validates template names. It is pure Node with no Electron imports, so `node --test` can import it.
- A **New from Template** submenu and a **Save As Template…** item in the File menu (`desktop/main.ts`). The menu is rebuilt so that the list stays current.
- New `ipcMain.handle("action")` cases: `template` (read one template) and `saveTemplate`. There is also a menu click that opens the folder.
- A pure `fillTemplate(text, now)` in `src/model.ts`.
- Renderer commands `New from Template` and `Save As Template…` in `src/app.tsx`.
- An optional text field in the in-app dialog (`src/confirm.tsx`) for the template name.
- Tests and the README.

## Non-goals
- No Handlebars library, conditionals, loops, helpers or custom variables. Only the three placeholders below are supported.
- No template editor or manager UI. Users manage templates in the file system, which **Open Templates Folder** opens.
- No sidebar section or startup chooser for templates.
- No subfolders or categories. Only top-level files are listed.
- No change to `Ctrl/⌘+N`, which still opens a blank document. No new shortcuts.
- No cursor placement or tab stops inside a template.
- No sync or export of templates.

## Behaviour

### Templates folder
- Path: `path.join(app.getPath("userData"), "templates")`, next to `themes`. `MARKUS_TEST_HOME` redirects it the same way.
- **Seeding** (`seedTemplates(root)`): when `root` does **not** exist, create it and write `Dev Journal.md` and `AI Skill File.md` from string constants in `desktop/templates.ts`. When the folder already exists, write nothing, even if it is empty. A user who deletes a built-in template doesn't get it back. Seeding runs once in `app.whenReady()`, before the first menu build. If seeding fails (for example the disk is read-only), log it and carry on with an empty list.
- The constants must be in TypeScript because `build.files` is `dist/**/*` and main is bundled by esbuild. Loose `.md` files would not ship.
- Built-in content, copied from the issue word for word apart from `# Tasks`. Each file ends with a newline. Trailing spaces count:
  - `name: `, `description: `, the Dev Journal `- ` and the first `- [ ] ` each end with **one space**.
  - The last `- [ ]` has no trailing space.
  - `Dev Journal.md`:
    ```markdown
    {{current date}} Dev Journal

    # Tasks
    - 
    ```
  - `AI Skill File.md`:
    ```markdown
    ---
    name: 
    description: 
    ---

    # {Insert Skill Name}
    Description...

    ## Phase 1 -...

    ## Checklist
    - [ ] 
    - [ ]
    ```

### Listing (`listTemplates(root)`)
- Returns `{ file, name }[]` sorted by `name` with `localeCompare`.
- Includes top-level entries that are regular files (no symlinks or directories), don't start with `.`, and have an extension in `extensions` from `src/model.ts`, matched case-insensitively.
- `name` is the file name without its extension. When two files share a name (`Notes.md` and `Notes.txt`), both are shown with their full file names so they can be told apart.
- A missing folder returns `[]` and does not throw.

### Template names (`templateName(input)` in `src/model.ts`, re-exported by `desktop/templates.ts`)
- Trims the input. Returns the clean name, or throws `Error` with a message the user can read.
- Rejected:
  - an empty name
  - more than 100 characters
  - any of `\ / : * ? " < > |`
  - control characters
  - a leading `.`
  - a trailing `.` or space
  - Windows reserved device names (`con`, `prn`, `aux`, `nul`, `com1`–`com9`, `lpt1`–`lpt9`), ignoring case
- The message is: `Template names can't be empty, start or end with a dot, or contain \ / : * ? " < > |.` A name over 100 characters gets `Template names can be at most 100 characters.` A reserved device name gets `That name is reserved by Windows.`

### Reading a template (IPC `template`, file)
- Main accepts only a `file` that exactly matches an entry from a fresh `listTemplates(templates)`. Anything else throws `Unknown template.` Template paths are **never** added to `allowed` or `roots`.
- Returns the text read with `read()` from `desktop/files.ts`, so files that aren't UTF-8 fail with that function's existing message.

### New from Template (renderer)
- The menu item click sends `send("New from Template", [file])`.
- `command("New from Template", [file])`:
  1. `text = fillTemplate(await call("template", file), new Date())`
  2. Push `{ ...fresh(), text, base: "" }` and select it, exactly as `New` does (`push`, `s.hidden = false`, `full(false)`).
- The document is an **Untitled** draft: `path: ""`. It starts **dirty**: the unsaved dot shows, closing it asks Save/Discard/Cancel, and recovery keeps it. `Save` opens the save dialog with `Untitled.md`, the same as New, so it can never write to the template file.
- If the read fails, the error appears in the existing notice bar through `fail()`, and no document is created.
- While Settings is open, `New from Template` returns to the editor first, as `New` does (add it to the `backToEditor` list in `command()`). While a dialog is open (`isAsking()`), it is ignored like other menu commands.

### Placeholders (`fillTemplate(text, now)` in `src/model.ts`)
- The pattern is `/\{\{\s*(current\s+date|current\s+local\s+time|current\s+datetime)\s*\}\}/gi`. Runs of spaces inside the braces count as one space, and case is ignored.
- Every value uses the **local** getters (`getFullYear`, `getMonth`, `getDate`, `getHours`, `getMinutes`) and is padded with zeros. Never use `toISOString()`, which gives the wrong day near midnight.

  | Placeholder | Value |
  | --- | --- |
  | `{{current date}}` | `2026-12-16` |
  | `{{current local time}}` | `09:05` (24-hour) |
  | `{{current datetime}}` | `2026-12-16 09:05` |
- Text that doesn't match stays exactly as it is, including unknown `{{foo}}`, the single-brace `{Insert Skill Name}` and unclosed braces.
- Filling happens once, when the document is created. Template files stay unexpanded on disk.

### Save As Template… (renderer + IPC `saveTemplate`, name, text, replace)
1. The in-app dialog opens with the title **Save as template** and a text field labelled **Template name**. The field is filled in with the current document's file name without its extension (`nameOf(d.path)`), or left empty for Untitled and What's New drafts. The buttons are **Cancel** and **Save** (primary). Enter submits the dialog and Escape cancels it.
2. The renderer runs the same name check (a copy of the rule in `src/model.ts`, or `templateName` exported from there) so that it can show the error inside the dialog and keep it open. Main checks the name again and is the authority.
3. `call("saveTemplate", name, d.text, false)`:
   - If a template with that name already exists, main writes nothing and returns `{ exists: true }`. The comparison ignores case and covers any extension in `extensions`. The renderer then asks **Replace template "‹name›"?**, with the detail `The existing template will be overwritten.` and the buttons **Cancel** and **Replace** (danger). On Replace it calls again with `replace = true`. Main writes over the existing file, keeping its extension. If more than one file has that name (`Notes.md` and `Notes.txt`), it overwrites the `.md` file when there is one, and otherwise the first file in the sorted listing.
   - Otherwise main writes `‹name›.md` with `atomic()`, creating the folder with `mkdir -p` if it's missing.
   - On success, main rebuilds the menu and returns `{ file }`.
4. The current document is **not** changed: its `path`, `base`, dirty state and title stay as they were. The text is saved as it stands, so any placeholders the user typed stay unexpanded.
5. While Settings is open, Save As Template… does nothing (add it to the ignore list). The template text is `d.text`, the Markdown source, whichever view is showing.

### Open Templates Folder
- A menu click in main runs `shell.openPath(templates)`, after a `mkdir -p` so it works even when seeding failed. It needs no IPC.

### Menu (`desktop/main.ts`)
- `menus()` takes the template list and can run again. It builds the File menu explicitly, because `group()` only handles flat strings:
  ```
  New                      Ctrl+N
  New from Template      ▸ Dev Journal
                           AI Skill File
                           ─────────────
                           Open Templates Folder
  Open File…               Ctrl+O
  …
  Save                     Ctrl+S
  Save As…                 Ctrl+Shift+S
  Save As Template…
  Discard Changes
  …
  ```
  - When the list is empty, the submenu shows a disabled **No templates** item, then the separator and **Open Templates Folder**.
  - The other items keep their current labels and order.
- Refreshing:
  - `refreshMenu()` runs `listTemplates` then `menus(list)`.
  - It runs at startup, after a successful `saveTemplate`, and in the `"menu"` action before `menu.popup(...)`. The last one is how files dropped into the folder by hand appear on Windows, where the menu only opens from the in-app button.
  - On macOS it also runs on the window's `focus` event, then calls `Menu.setApplicationMenu` again. Switching back from Finder after adding a file therefore updates the menu bar.
  - Windows keeps `win.setMenu(null)`.
- Neither new item has an accelerator, so the renderer keydown `map` doesn't change.

## Edge cases
- The templates folder exists but is empty: nothing is seeded, and the submenu shows **No templates**.
- A template file is deleted or renamed between opening the menu and clicking: `template` throws `Unknown template.`, which shows in the notice bar.
- A template that isn't UTF-8 or is binary: `read()` throws `Please open a UTF-8 text file.`, which shows in the notice bar.
- `.txt` templates create a normal draft. They don't switch to raw view.
- A large template file: no extra limit. It loads like opening a file.
- `Notes.md` and `notes.MD` on a case-insensitive file system can't both exist. Saving `notes` when `Notes.md` exists counts as a clash and asks before replacing.
- A name such as `../x`, `a/b` or `CON`: rejected in the renderer and in main.
- Save As Template on an empty document saves an empty template. That's allowed.
- The midnight boundary: `fillTemplate` reads `now` once, so the date and time agree.
- In rendered view, Milkdown may normalise the empty `- ` and `- [ ]` list items. The template text is exact when the document is created, and any later normalisation is the editor's existing behaviour.
- The README already uses "templates" for Typora themes (line 44). The new section says "document templates" to avoid confusion.

## Tests that prove it
`tests/templates.test.mjs` (node:test, temporary folders, imports `../desktop/templates.ts` and `../src/model.ts`):
1. `seedTemplates` on a missing folder writes exactly `Dev Journal.md` and `AI Skill File.md` with the content above, including `# Tasks`.
2. `seedTemplates` on an existing folder, empty or with one built-in deleted, writes nothing.
3. `listTemplates`:
   - skips directories, dotfiles and other extensions such as `.css`
   - lists `.md`, `.markdown` and `.txt`
   - sorts by name
   - shows full file names when two files share a name
   - returns `[]` for a missing folder
4. `templateName` accepts `Dev Journal` and trims `  Dev Journal  ` to `Dev Journal`. It rejects `""`, `  `, `.hidden`, `a/b`, `a\b`, `x:`, `CON`, `com1`, `name.` and a 101-character name.
5. `saveTemplate(root, name, text, replace)` (the helper behind the IPC case):
   - writes `‹name›.md`
   - returns `{ exists: true }` without writing when the name is taken, ignoring case
   - overwrites when `replace` is true, keeping the existing extension
   - with `Notes.md` and `Notes.txt` both present, overwrites `Notes.md` and leaves `Notes.txt` alone
6. `fillTemplate`, with a fixed local `new Date(2026, 0, 5, 9, 7)`:
   - `{{current date}}` → `2026-01-05`
   - `{{ Current  Local Time }}` → `09:07`
   - `{{current datetime}}` → `2026-01-05 09:07`
   - `{{foo}}`, `{Insert Skill Name}` and `{{current date` are unchanged
   - several occurrences are all replaced
   - with `new Date(2026, 11, 31, 23, 59)`, the date is `2026-12-31` in any time zone

`tests/renderer.mjs`, with a fake bridge: add `template` (returns the Dev Journal text) and `saveTemplate` (records its arguments and returns `{ exists: true }` once, then `{ file }`).

7. `command("New from Template", ["Dev Journal.md"])` creates a new active Untitled document:
   - its source starts with today's `YYYY-MM-DD Dev Journal`
   - it contains `# Tasks`
   - it has no `{{`
   - it is dirty
   - Ctrl+S sends `save` with `path: ""`
8. `Save As Template…` on the sample document:
   - the dialog shows **Template name** filled in with `Trail planner`
   - Save leads to the Replace prompt, and Replace calls `saveTemplate` with `replace = true` and the document's text
   - afterwards the document's `path` and `base` are unchanged and it isn't dirty
9. An invalid name such as `a/b` shows the error in the dialog and doesn't call `saveTemplate`. Cancel closes the dialog without calling it.
10. Pressing Ctrl+N still creates an empty document.

`tests/smoke.mjs` (Electron with `MARKUS_TEST_HOME`):

11. After launch, `‹home›/templates/Dev Journal.md` and `AI Skill File.md` exist. A second launch, after deleting one, doesn't bring it back.

Manual check (not automated):
- On Windows: the in-app menu shows the New from Template submenu, and a file dropped into the folder appears the next time the menu opens.
- On macOS: the menu bar updates after switching back to the app.
- Open Templates Folder opens Explorer or Finder.

## Risks
- **Menu rebuild.** Rebuilding `Menu` on every popup and focus is new. It must not break the macOS app menu, roles or the Settings item. The mitigations are to keep `menus()` the only builder and to check both platforms by hand.
- **IPC surface.** The new actions take names, not paths, and are matched against a fresh listing. A mistake here could let the renderer read or write outside the templates folder. Main must validate again, and tests cover it.
- **Dialog change.** Adding a text field to the shared dialog could affect the existing Save/Discard prompts. The field is optional and absent by default, so the existing renderer tests must still pass.
- **Spec defaults.** The five defaults (submenu, formats, seed-once, in-app name prompt, `# Tasks`) were not confirmed by the owner. Each is local to one module and cheap to change.
- **Rendered-view normalisation.** Empty list items may change on the first edit. This is existing behaviour and is noted in the README.
