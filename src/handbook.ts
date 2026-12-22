import { Notice } from "obsidian";
import { guidePath, guides, official, upgrade } from "./guides";
import { schedule } from "./cards";
import { button, dialog, el } from "./ui";
import type Pacer from "./main";
import type { Item, EventRow } from "./core";

export function activities(n: number, h: EventRow[]) {
  const [title, , q, a, text] = guides[n];
  const base = { title, path: guidePath(n), stage: 4, tags: [], guide: n };
  const id = "guide-card:" + n;

  return [
    {
      ...base,
      id,
      text: q,
      card: { q, a, file: base.path, ...schedule(id, h) },
    },
    { ...base, id: "guide-exercise:" + n, text, kind: "Conceptual" },
  ] as Item[];
}
export function enrolled(p: Pacer, h: EventRow[]) {
  return guides
    .flatMap((_, n) => activities(n, h))
    .filter((i) => p.c.enrolled.includes(i.id) && p.store.file(i.path));
}
export async function practice(p: Pacer, n: number, page: HTMLElement) {
  const tasks = activities(n, await p.store.history());
  page.classList.add("pacer");
  const toggle = async (ids: string[]) => {
    const set = new Set(p.c.enrolled);
    const remove = ids.every((id) => set.has(id));
    for (const id of ids) {
      if (remove) set.delete(id);
      else set.add(id);
    }
    p.c.enrolled = [...set];
    await p.saveData(p.c);
    page.replaceChildren();
    await practice(p, n, page);
    p.refresh();
  };
  for (const i of tasks) {
    const row = el(page, "div", "", "pacer-row");
    el(row, "span", i.card ? "Flashcard" : "Exercise");
    button(row, "Practice now", async () => {
      await p.open();
      await p.start([i]);
    });
    button(row, p.c.enrolled.includes(i.id) ? "Remove" : "Enroll", () =>
      toggle([i.id]),
    );
  }
  button(
    page,
    tasks.every((i) => p.c.enrolled.includes(i.id))
      ? "Remove guide activities"
      : "Enroll whole guide",
    () => toggle(tasks.map((i) => i.id)),
  );
}
export async function install(p: Pacer) {
  let changes = 0;
  const conflicts = [];
  for (let n = 0; n < guides.length; n++) {
    const path = guidePath(n);
    const f = p.store.file(path);
    const old = await p.store.read(path);
    const next = official(n);
    const result = await upgrade(old, next);
    if (f && (result.conflict || !old)) {
      conflicts.push({ n, f, old, next, ...result });
      continue;
    }
    if (old === result.proposed) continue;
    if (f)
      await p.app.vault.process(f, (md) => (md === old ? result.proposed : md));
    else await p.store.write(path, result.proposed);
    changes++;
  }
  new Notice(changes + " handbook guides installed or updated");
  if (!conflicts.length) return;
  const m = dialog(p.app, "Review handbook edits");
  for (const c of conflicts) {
    const section = el(m.contentEl, "section");
    const done = () => {
      section.remove();
      if (!m.contentEl.children.length) m.close();
    };
    el(section, "h3", guides[c.n][0]);
    if (!c.canReplace) {
      el(section, "p", "Missing section markers. File left untouched.");
      continue;
    }
    const row = el(section, "div", "", "pacer-columns");
    const a = c.current.split("\n"),
      b = c.next.split("\n");
    let start = 0;
    while (start < a.length && a[start] === b[start]) start++;
    let end = 0;
    while (
      end < Math.min(a.length, b.length) - start &&
      a[a.length - end - 1] === b[b.length - end - 1]
    )
      end++;
    el(row, "p", "Your changes\n" + a.slice(start, a.length - end).join("\n"));
    el(
      row,
      "p",
      "Official changes\n" + b.slice(start, b.length - end).join("\n"),
    );
    button(row, "Keep mine", done);
    button(row, "Replace official section", async () => {
      await p.app.vault.process(c.f, (md) => {
        if (md !== c.old) throw Error("Guide changed. Check updates again.");

        return c.proposed;
      });
      done();
    });
  }
}
export async function help(p: Pacer, n: number) {
  if (!p.store.file(guidePath(n))) {
    const m = dialog(p.app, "Install PACER handbook?");
    el(
      m.contentEl,
      "p",
      "Create 15 guides in 5 - Structure/PACER Handbook. Practice activities are opt-in.",
    );
    button(
      m.contentEl,
      "Install guides",
      async () => {
        m.close();
        await install(p);
        if (p.store.file(guidePath(n))) await help(p, n);
      },
      true,
    );

    return;
  }
  await p.app.workspace.getLeaf("tab").openFile(p.store.file(guidePath(n))!);
}
