# 0040: Add templates — document templates and Save As Template (#40)

**Built.** File → **New from Template** lists the `.md`/`.markdown`/`.txt` files in `userData/templates` (plus **Open Templates Folder**, or a disabled **No templates**) and opens the chosen one as a dirty Untitled draft with placeholders filled. File → **Save As Template…** prompts for a name in the in-app dialog (now with an optional text field, `src/confirm.tsx`) and writes the current text there; a clash asks **Replace template "name"?**. Code: `desktop/templates.ts` (seed, list, read, save), `fillTemplate`/`templateName` in `src/model.ts`, IPC actions `template` and `saveTemplate`, README section.

**Decisions** (the intent's five open questions had no owner answers; the spec defaults below were used)
- **A submenu, not a picker on New.** `Ctrl/⌘+N` stays blank; the new items have no shortcuts.
- **Plain string replacement, no Handlebars.** `{{current date}}` has a space and isn't valid Handlebars anyway. Three placeholders in local time: `{{current date}}` (YYYY-MM-DD), `{{current local time}}` (HH:mm), `{{current datetime}}`; case and inner spaces ignored, unknown ones left as written, `now` read once so date and time agree.
- **Seed once, then they're user files.** Built-ins are copied only when the folder doesn't exist, so a deleted one never returns. They live as TS constants because only the bundled `dist/` ships. `#Tasks` became `# Tasks` so it renders as a heading.
- **Drafts are never linked to the template path**; template paths are never added to `allowed`, and `readTemplate` accepts only a file name from a fresh listing (`Unknown template.` otherwise), blocking traversal.
- **Menu kept current by rebuilding** at startup, before the in-app menu pops up, after a successful save, and on window focus on macOS (the menu bar can't refresh on open).
- **Saving keeps the document unchanged**; on replace the existing file's extension is kept, `.md` preferred. Name clashes ignore case. Two files sharing a name show full file names.
- **Departures from the spec:** Windows reserved names are rejected with an extension too (`nul.txt`), matching the theme importer; `&` is escaped in menu labels on Windows/Linux; Electron's "Error invoking remote method" prefix is stripped so notices read as designed.

**Rejected alternatives**
- A Handlebars dependency, conditionals or custom variables: more than the issue needs, and its own syntax wouldn't accept the issue's placeholders.
- Loose built-in `.md` files in the repo: wouldn't ship. Re-seeding missing built-ins: would undo user deletions.
- A template manager UI, sidebar section, startup chooser or subfolders: out of scope; the file system plus Open Templates Folder covers it.
- A toast after Save As Template: the template simply appears in the menu next time it opens.

**Not verified.** The manual pass on Windows and macOS (menu refresh on popup/focus, Open Templates Folder in Explorer/Finder) was not run. Automated tests: unit, renderer and desktop smoke all pass.
