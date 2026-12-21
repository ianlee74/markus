export type Options = {
  text: string;
  base: string;
  spell: boolean;
  wrap: boolean;
  lines: boolean;
  change: (s: string) => void;
  raw: () => void;
  link: (s: string) => void;
};
export type Controller = {
  focus: () => void;
  configure: (options: Pick<Options, "lines" | "wrap" | "spell">) => void;
  destroy: () => void;
  insert: (s: string) => void;
  /** Inserts at the document position under the viewport point (x, y). */
  insertAt: (s: string, x: number, y: number) => void;
  search: (q: string, step: number) => string;
  ready: () => Promise<unknown>;
};
export const tasks: Record<string, string> = {
  Heading: "## …",
  Bold: "**…**",
  Italic: "*…*",
  Strikethrough: "~~…~~",
  "Bullet List": "- …",
  Quote: "> …",
  Link: "[…](https://example.com)",
  Table: "| Column | Value |\n| --- | --- |\n| … | 1 |",
  "Code Block": "```js\n…\n```",
  "Mermaid Diagram": "```mermaid\nflowchart LR\n A --> B\n```",
  "Math Block": "$$\nx^2\n$$",
};
