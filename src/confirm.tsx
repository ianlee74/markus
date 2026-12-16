import { useLayoutEffect, useRef, useState } from "react";

export type ConfirmButton = {
  label: string;
  kind?: "default" | "primary" | "danger";
  /** Value resolved when clicked; defaults to the button's position. */
  value?: number;
};
export type ConfirmInput = {
  label: string;
  value: string;
  /** Returns an error message, or "" when the value is acceptable. */
  validate?: (v: string) => string;
};
export type ConfirmOptions = {
  title: string;
  detail?: string;
  /** Index 0 is always Cancel. */
  buttons: ConfirmButton[];
  /** Optional text field; Enter activates the primary button. */
  input?: ConfirmInput;
};

let current: {
  opts: ConfirmOptions;
  done: (n: number) => void;
  id: number;
  value: string;
  error: string;
} | null = null;
let listener: (() => void) | null = null;
let serial = 0;

export function isAsking() {
  return current !== null;
}

export function confirm(opts: ConfirmOptions): Promise<number> {
  if (current) return Promise.resolve(0);
  return new Promise((resolve) => {
    current = {
      opts,
      done: resolve,
      id: ++serial,
      value: opts.input?.value ?? "",
      error: "",
    };
    listener?.();
  });
}

/** Ask for a line of text; resolves to the trimmed value, or null on Cancel. */
export async function prompt(
  opts: ConfirmOptions & { input: ConfirmInput },
): Promise<string | null> {
  let value = "";
  const n = await confirm({
    ...opts,
    input: {
      ...opts.input,
      validate: (v) => {
        value = v;
        return opts.input.validate?.(v) ?? "";
      },
    },
  });
  return n ? value.trim() : null;
}

function finish(n: number) {
  const c = current;
  if (!c) return;
  if (n && c.opts.input) {
    const error = c.opts.input.validate?.(c.value) ?? "";
    if (error) {
      c.error = error;
      listener?.();
      return;
    }
  }
  current = null;
  c.done(n);
  listener?.();
}

export function ConfirmDialog({ restore }: { restore: () => void }) {
  const [, tick] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const before = useRef<Element | null>(null);
  listener = () => tick((n) => n + 1);
  const c = current;
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !el.open) {
      before.current = document.activeElement;
      el.showModal();
      field.current?.focus();
      field.current?.select();
    }
  });
  useLayoutEffect(() => {
    if (c) return;
    const b = before.current as HTMLElement | null;
    before.current = null;
    if (b) {
      if (b.isConnected) b.focus();
      else restore();
    }
  }, [c]);
  if (!c) return null;
  const { title, detail, buttons, input } = c.opts;
  const primary = buttons.findIndex((b) => b.kind === "primary");
  return (
    <dialog
      key={c.id}
      ref={ref}
      className="confirm"
      aria-labelledby="confirm-title"
      aria-describedby={detail ? "confirm-detail" : undefined}
      onCancel={(e) => {
        e.preventDefault();
        finish(0);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) finish(0);
      }}
    >
      <h2 id="confirm-title">{title}</h2>
      {detail && <p id="confirm-detail">{detail}</p>}
      {input && (
        <form
          className="field"
          onSubmit={(e) => {
            e.preventDefault();
            if (primary >= 0) finish(buttons[primary].value ?? primary);
          }}
        >
          <label htmlFor="confirm-input">{input.label}</label>
          <input
            id="confirm-input"
            ref={field}
            type="text"
            spellCheck={false}
            autoComplete="off"
            value={c.value}
            aria-invalid={!!c.error}
            aria-describedby={c.error ? "confirm-error" : undefined}
            onChange={(e) => {
              c.value = e.target.value;
              c.error = "";
              listener?.();
            }}
          />
          {c.error && (
            <p id="confirm-error" className="error" role="alert">
              {c.error}
            </p>
          )}
        </form>
      )}
      <div className="actions">
        {buttons.map((b, i) => (
          <button
            key={b.label}
            type="button"
            className={b.kind && b.kind !== "default" ? b.kind : undefined}
            autoFocus={!input && i === 0}
            onClick={() => finish(b.value ?? i)}
          >
            {b.label}
          </button>
        ))}
      </div>
    </dialog>
  );
}
