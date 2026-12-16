import fs from "node:fs";
import path from "node:path";
import { atomic, read } from "./files.ts";
import { extensions, templateName } from "../src/model.ts";
export { templateName };

// Kept in code, not loose files: only the bundled dist/ ships. Trailing
// spaces are deliberate (see docs/specs/40/spec.md).
export const DEV_JOURNAL = "{{current date}} Dev Journal\n\n# Tasks\n- \n";
export const AI_SKILL_FILE =
  "---\nname: \ndescription: \n---\n\n# {Insert Skill Name}\nDescription...\n\n## Phase 1 -...\n\n## Checklist\n- [ ] \n- [ ]\n";
export const BUILT_IN: Record<string, string> = {
  "Dev Journal.md": DEV_JOURNAL,
  "AI Skill File.md": AI_SKILL_FILE,
};

export type Template = { file: string; name: string };

/** Create the folder with the built-in templates, only when it doesn't exist yet. */
export function seedTemplates(root: string) {
  if (fs.existsSync(root)) return false;
  fs.mkdirSync(root, { recursive: true });
  for (const [file, text] of Object.entries(BUILT_IN))
    atomic(path.join(root, file), text);
  return true;
}

const stem = (file: string) => file.slice(0, file.length - path.extname(file).length);
const usable = (file: string) =>
  !file.startsWith(".") &&
  extensions.includes(path.extname(file).slice(1).toLowerCase());

export function listTemplates(root: string): Template[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(root, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = entries
    .filter((e) => e.isFile() && usable(e.name))
    .map((e) => e.name);
  const counts = new Map<string, number>();
  for (const f of files) {
    const k = stem(f).toLowerCase();
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return files
    .map((file) => ({
      file,
      name: counts.get(stem(file).toLowerCase())! > 1 ? file : stem(file),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Read a template by its file name; only names from a fresh listing are accepted. */
export function readTemplate(root: string, file: string) {
  if (
    typeof file !== "string" ||
    !listTemplates(root).some((t) => t.file === file)
  )
    throw Error("Unknown template.");
  return read(path.join(root, file));
}

export function saveTemplate(
  root: string,
  input: string,
  text: string,
  replace: boolean,
): { exists: true } | { file: string } {
  const name = templateName(input);
  if (typeof text !== "string") throw Error("Invalid template text.");
  const same = listTemplates(root).filter(
    (t) => stem(t.file).toLowerCase() === name.toLowerCase(),
  );
  if (same.length && !replace) return { exists: true };
  const file =
    same.find((t) => path.extname(t.file).toLowerCase() === ".md")?.file ??
    same[0]?.file ??
    name + ".md";
  fs.mkdirSync(root, { recursive: true });
  atomic(path.join(root, file), text);
  return { file };
}
