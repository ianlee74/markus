# Intent: Add templates (#40)

Source: the `sdlc:intent` comment on ianlee74/markus#40. No PR was open, so this is the first run. The intent's five open questions have **no answers on the issue yet**. Each is settled below with a default marked "unanswered, spec default". The owner can overturn any of them when reviewing the spec PR. All of them are cheap to change.

## Summary
Add document templates. When you create a new file you can start from a template that already has text in it. The app ships two templates, Dev Journal and AI Skill File. Users can add their own by putting files in a templates folder or by using a new **File > Save As Template** command. Templates can include simple placeholders such as `{{current date}}` and `{{current local time}}`, which are filled in when the document is created.

## Type
Feature. Today New always opens an empty document (`fresh()` in `src/model.ts` returns `text: ""`).

## Goals
- Choose a template when making a new document, and keep a blank option.
- Keep templates in a user folder, `userData/templates`, next to the existing `userData/themes`.
- Save the current document into that folder with Save As Template.
- Fill in date and time placeholders when the document is created.
- Ship the two templates from the issue as starting content.

## Affected areas
- `desktop/main.ts` needs:
  - a Save As Template entry and a way to pick a template from New in the File menu in `menus()`
  - a templates path next to the `userData` themes path
  - actions in `ipcMain.handle("action", …)` to read and save templates
- `desktop/themes.ts` is the closest existing pattern for a user-content folder. The new code goes in a new `desktop/templates.ts`.
- `src/app.tsx` needs the new commands in the menu command switch (`case "New"`), the template picker and the Save As Template flow.
- `src/model.ts`: `fresh()` itself is unchanged. A document made from a template spreads `fresh()` and sets its text, and the placeholder filling lives in this file.
- `tests/` needs new tests.
- The spec found that `desktop/preload.ts`, the IPC bridge, and `desktop/files.ts` need **no change**. The generic `call` bridge carries the new actions, and the existing `atomic` and `read` are reused. The spec adds `src/confirm.tsx` for the name field and `README.md` for the user docs.

## Acceptance (from the intent)
- New still gives a blank document by default, and the template choice is easy to reach.
- On first use, the Dev Journal and AI Skill File templates are available with the content from the issue.
- In a new Dev Journal document, `{{current date}}` has been replaced with today's local date.
- Save As Template writes the current document into the templates folder, and the new template shows up straight away.
- Template files placed in the folder by hand are listed.
- Saving a new document made from a template behaves like saving Untitled: it never overwrites the template.

## Open questions and the defaults used
1. **How New picks a template.** *Unanswered, spec default:* a **File > New from Template** submenu that lists the templates, then **Open Templates Folder**. `Ctrl/⌘+N` stays blank. The new items have no shortcuts.
2. **Handlebars or string replacement.** *Unanswered, spec default:* simple string replacement with no new dependency, because `{{current date}}` has a space and isn't valid Handlebars. The variables are:
   - `{{current date}}` → `YYYY-MM-DD`
   - `{{current local time}}` → `HH:mm` (24-hour)
   - `{{current datetime}}` → `YYYY-MM-DD HH:mm`

   All use local time. Matching ignores case and extra spaces inside the braces. Unknown placeholders are left as they are.
3. **Where built-in templates live.** *Unanswered, spec default:* they are copied into `userData/templates` once, when that folder doesn't exist yet. After that they are ordinary user files: users can edit or delete them, and a deleted one does not come back.
4. **Save As Template name and clashes.** *Unanswered, spec default:* an in-app dialog asks for the template name. It is filled in with the document's file name without the extension, or left empty for an Untitled draft. If the name is already taken, a second in-app prompt asks before replacing the template.
5. **`#Tasks` heading.** *Unanswered, spec default:* `# Tasks`, so that Markdown treats it as a heading. The first line, `{{current date}} Dev Journal`, stays plain text as the issue wrote it.

## Constraint
A document made from a template opens as a new Untitled draft. It is not linked to the template's path.
