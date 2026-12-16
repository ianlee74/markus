# Plan: Add templates (#40)

Build the steps in this order. Each step should leave `npm run build` and `npm test` green.

1. **Placeholder filling.** Add `fillTemplate(text, now)` to `src/model.ts`. Also add `templateName(input)` there so that the renderer and main share one rule; `desktop/templates.ts` re-exports it.
   - Files: `src/model.ts`, `tests/templates.test.mjs` (new; the `fillTemplate` and `templateName` cases, tests 4 and 6).
   - Check: `npm test`.

2. **Templates module.** Create `desktop/templates.ts` with:
   - the `DEV_JOURNAL` and `AI_SKILL_FILE` string constants
   - `seedTemplates(root)`, `listTemplates(root)` and `readTemplate(root, file)`, which throws `Unknown template.` unless `file` is in the listing
   - `saveTemplate(root, name, text, replace)`, which writes through `atomic` from `./files.ts`

   Use only syntax that `node --test` can strip, and `.ts` import extensions, as `themes.ts` does.
   - Files: `desktop/templates.ts`, `tests/templates.test.mjs` (tests 1–3 and 5).
   - Check: `npm test`.

3. **Main process.**
   - In `desktop/main.ts`: add the `templates` path next to `themes` and call `seedTemplates` in `whenReady` before `menus()`.
   - Make `menus(list)` rebuild the menu. It builds the File menu explicitly, with the **New from Template** submenu (items send `"New from Template"` with `[file]`; **No templates** when empty; separator; **Open Templates Folder** → `shell.openPath`), plus **Save As Template…** after **Save As…**.
   - Add `refreshMenu()` and call it:
     - at startup
     - in the `"menu"` action before `popup`
     - on `win` `focus` when `mac`
     - after a successful `saveTemplate`
   - Add the `template` and `saveTemplate` action cases. Never add template paths to `allowed`.
   - Files: `desktop/main.ts`.
   - Check: `npm run build`, then `npm start`. Open the in-app menu: File > New from Template lists Dev Journal and AI Skill File.

4. **Name field in the dialog.**
   - Extend `ConfirmOptions` in `src/confirm.tsx` with an optional `input?: { label: string; value: string; validate?: (v: string) => string }`. The `validate` function returns an error message or `""`.
   - With `input` set, the dialog shows a labelled text field that gets focus with its text selected, and an inline error line. Enter activates the primary button.
   - Add `prompt(opts): Promise<string | null>`, which resolves to the trimmed value, or `null` on Cancel.
   - Leave the existing `confirm()` behaviour unchanged.
   - Files: `src/confirm.tsx`, `src/style.css` (field and error styles that reuse the dialog's tokens).
   - Check: `npm run build && npm run test:renderer`. The existing dialog tests still pass.

5. **Renderer commands.** In `command()` in `src/app.tsx`:
   - Add `case "New from Template"`: call `template`, run `fillTemplate`, and push `{ ...fresh(), text, base: "" }` the way New does.
   - Add `case "Save As Template…"`: prompt for the name, call `saveTemplate`, ask before replacing on `{ exists: true }`, and leave the document unchanged.
   - Add `"New from Template"` to the Settings back-to-editor list and `"Save As Template…"` to the Settings ignore list.
   - Files: `src/app.tsx`.
   - Check: `npm start`.
     - New from Template > Dev Journal opens `Untitled N`, with today's date and the unsaved dot.
     - Save asks for a location.
     - Save As Template… with a new name adds it to the submenu straight away.
     - Using the same name again asks before replacing.

6. **Renderer tests.** Add `template` and `saveTemplate` stubs to the fake `window.markus.call`, then add tests 7–10 from the spec.
   - Files: `tests/renderer.mjs`.
   - Check: `npm run build && npm run test:renderer`.

7. **Desktop smoke test.** Assert that the templates are seeded under `MARKUS_TEST_HOME`, and that a deleted one isn't recreated on relaunch (test 11).
   - Files: `tests/smoke.mjs`.
   - Check: `npm run build && npm run test:desktop`.

8. **User docs.** Add a "Document templates" section to the README. Its wording is in `design.md`.
   - Files: `README.md`.
   - Check: read it against the built app.

9. **Manual pass on both platforms.**
   - Windows: the in-app menu and a template dropped into the folder by hand.
   - macOS: the menu bar refreshes after Finder.
   - Both: Open Templates Folder.

   Record the results, or the fact that they weren't run, in the PR.
