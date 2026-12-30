import { App, Modal, Notice } from "obsidian";

export function el<K extends keyof HTMLElementTagNameMap>(
  p: HTMLElement,
  tag: K,
  text = "",
  cls = "",
) {
  const e = p.ownerDocument.createElement(tag);
  e.textContent = text;
  e.className = cls;
  p.append(e);

  return e;
}
export function error(e: unknown) {
  new Notice(
    e instanceof Error ? e.message : "PACER could not complete that action",
  );
}
export function button(
  p: HTMLElement,
  label: string,
  fn: () => unknown,
  primary = false,
) {
  const b = el(p, "button", label, primary ? "mod-cta" : "");
  b.onclick = async () => {
    if (b.disabled) return;
    b.disabled = true;
    try {
      await fn();
    } catch (e) {
      error(e);
    } finally {
      b.disabled = false;
    }
  };

  return b;
}
export function input(
  p: HTMLElement,
  label: string,
  value = "",
  multi = false,
) {
  const l = el(p, "label", label);
  const e = multi ? el(l, "textarea") : el(l, "input");
  e.value = value;

  return e;
}
export function select(
  p: HTMLElement,
  label: string,
  choices: readonly string[],
  value = "",
) {
  const s = el(el(p, "label", label), "select");
  for (const name of choices) el(s, "option", name).value = name;
  if (choices.includes(value)) s.value = value;

  return s;
}
export function dialog(app: App, title: string) {
  const m = new Modal(app);
  m.open();
  m.titleEl.textContent = title;
  m.contentEl.classList.add("pacer");

  return m;
}
export function link(p: HTMLElement, label: string, url: string) {
  const a = el(p, "a", label);
  a.href = url;
  a.target = "_blank";
  a.rel = "noreferrer noopener";
}

export function pages<T>(
  box: HTMLElement,
  items: T[],
  render: (row: T) => void,
) {
  let n = 0;
  const more = () => {
    for (const item of items.slice(n, n + 15)) render(item);
    n += 15;
    if (n < items.length) {
      const b = button(box, "Show more", () => {
        b.remove();
        more();
      });
    }
  };
  more();
}
