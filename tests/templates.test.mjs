import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import {
  seedTemplates,
  listTemplates,
  readTemplate,
  saveTemplate,
  templateName,
} from "../desktop/templates.ts";
import { fillTemplate } from "../src/model.ts";

function tmp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "markus-templates-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, "templates");
}
const DEV =
  "{{current date}} Dev Journal\n\n# Tasks\n- \n";
const SKILL = [
  "---",
  "name: ",
  "description: ",
  "---",
  "",
  "# {Insert Skill Name}",
  "Description...",
  "",
  "## Phase 1 -...",
  "",
  "## Checklist",
  "- [ ] ",
  "- [ ]",
  "",
].join("\n");

test("seedTemplates writes the two built-in templates into a missing folder", (t) => {
  const root = tmp(t);
  assert.equal(seedTemplates(root), true);
  assert.deepEqual(fs.readdirSync(root).sort(), [
    "AI Skill File.md",
    "Dev Journal.md",
  ]);
  assert.equal(fs.readFileSync(path.join(root, "Dev Journal.md"), "utf8"), DEV);
  assert.equal(
    fs.readFileSync(path.join(root, "AI Skill File.md"), "utf8"),
    SKILL,
  );
});

test("seedTemplates leaves an existing folder alone", (t) => {
  const root = tmp(t);
  fs.mkdirSync(root);
  assert.equal(seedTemplates(root), false);
  assert.deepEqual(fs.readdirSync(root), []);
  seedTemplates(path.join(root, "again"));
  fs.rmSync(path.join(root, "again", "Dev Journal.md"));
  assert.equal(seedTemplates(path.join(root, "again")), false);
  assert.deepEqual(fs.readdirSync(path.join(root, "again")), [
    "AI Skill File.md",
  ]);
});

test("listTemplates filters, sorts and disambiguates", (t) => {
  const root = tmp(t);
  assert.deepEqual(listTemplates(root), []);
  fs.mkdirSync(root);
  fs.mkdirSync(path.join(root, "Folder.md"));
  for (const f of [
    "Zeta.md",
    "alpha.markdown",
    "Plain.TXT",
    ".hidden.md",
    "style.css",
    "Notes.md",
    "Notes.txt",
  ])
    fs.writeFileSync(path.join(root, f), "x");
  assert.deepEqual(listTemplates(root), [
    { file: "alpha.markdown", name: "alpha" },
    { file: "Notes.md", name: "Notes.md" },
    { file: "Notes.txt", name: "Notes.txt" },
    { file: "Plain.TXT", name: "Plain" },
    { file: "Zeta.md", name: "Zeta" },
  ]);
});

test("readTemplate only reads listed templates", (t) => {
  const root = tmp(t);
  seedTemplates(root);
  assert.equal(readTemplate(root, "Dev Journal.md"), DEV);
  fs.writeFileSync(path.join(path.dirname(root), "secret.md"), "secret");
  for (const bad of ["../secret.md", "Missing.md", "", path.join(root, "Dev Journal.md")])
    assert.throws(() => readTemplate(root, bad), /Unknown template\./);
  fs.writeFileSync(path.join(root, "Binary.md"), Buffer.from([0, 1, 2]));
  assert.throws(
    () => readTemplate(root, "Binary.md"),
    /Please open a UTF-8 text file\./,
  );
});

test("templateName trims valid names and rejects unsafe ones", () => {
  assert.equal(templateName("Dev Journal"), "Dev Journal");
  assert.equal(templateName("  Dev Journal  "), "Dev Journal");
  const general =
    /Template names can't be empty, start or end with a dot, or contain/;
  for (const bad of ["", "  ", ".hidden", "a/b", "a\\b", "x:", "name.", "a\u0001b", "q?"])
    assert.throws(() => templateName(bad), general, JSON.stringify(bad));
  for (const bad of ["CON", "com1", "Lpt9", "nul.txt"])
    assert.throws(() => templateName(bad), /That name is reserved by Windows\./);
  assert.throws(
    () => templateName("a".repeat(101)),
    /Template names can be at most 100 characters\./,
  );
  assert.equal(templateName("a".repeat(100)), "a".repeat(100));
});

test("saveTemplate writes, detects clashes and replaces", (t) => {
  const root = tmp(t);
  assert.deepEqual(saveTemplate(root, " Weekly ", "one", false), {
    file: "Weekly.md",
  });
  assert.equal(fs.readFileSync(path.join(root, "Weekly.md"), "utf8"), "one");
  assert.deepEqual(saveTemplate(root, "weekly", "two", false), {
    exists: true,
  });
  assert.equal(fs.readFileSync(path.join(root, "Weekly.md"), "utf8"), "one");
  fs.writeFileSync(path.join(root, "Plain.txt"), "old");
  assert.deepEqual(saveTemplate(root, "plain", "new", true), {
    file: "Plain.txt",
  });
  assert.equal(fs.readFileSync(path.join(root, "Plain.txt"), "utf8"), "new");
  assert.ok(!fs.existsSync(path.join(root, "plain.md")));
  fs.writeFileSync(path.join(root, "Notes.md"), "md");
  fs.writeFileSync(path.join(root, "Notes.txt"), "txt");
  assert.deepEqual(saveTemplate(root, "Notes", "both", true), {
    file: "Notes.md",
  });
  assert.equal(fs.readFileSync(path.join(root, "Notes.md"), "utf8"), "both");
  assert.equal(fs.readFileSync(path.join(root, "Notes.txt"), "utf8"), "txt");
  for (const bad of ["../x", "a/b", "CON", ""])
    assert.throws(() => saveTemplate(root, bad, "x", true));
  assert.ok(!fs.existsSync(path.join(path.dirname(root), "x.md")));
  assert.deepEqual(
    fs.readdirSync(root).filter((f) => f.startsWith(".")),
    [],
  );
});

test("fillTemplate replaces date and time placeholders in local time", () => {
  const now = new Date(2026, 0, 5, 9, 7);
  assert.equal(fillTemplate("{{current date}}", now), "2026-01-05");
  assert.equal(fillTemplate("{{ Current  Local Time }}", now), "09:07");
  assert.equal(fillTemplate("{{current datetime}}", now), "2026-01-05 09:07");
  for (const same of ["{{foo}}", "{Insert Skill Name}", "{{current date", "{{current}}"])
    assert.equal(fillTemplate(same, now), same);
  assert.equal(
    fillTemplate("{{current date}} and {{CURRENT DATE}} at {{current local time}}", now),
    "2026-01-05 and 2026-01-05 at 09:07",
  );
  assert.equal(
    fillTemplate("{{current date}} Dev Journal", new Date(2026, 11, 31, 23, 59)),
    "2026-12-31 Dev Journal",
  );
  assert.equal(
    fillTemplate("{{current datetime}}", new Date(2026, 11, 31, 23, 59)),
    "2026-12-31 23:59",
  );
});
