import { Notice } from "obsidian";
import { guidePath, guides, official, upgrade } from "./guides";
import { schedule } from "./cards";
import { button, dialog, el } from "./ui";
import type Pacer from "./main";
import { handbook, type Item, type EventRow } from "./core";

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
  el(
    page,
    "p",
    "Choose Practice now to try one activity. Add it to daily review to repeat it when due. Removing it keeps your review history.",
  );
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
    const activity = i.card ? "Flashcard" : "Exercise";
    el(row, "span", activity);
    button(
      row,
      "Practice now",
      async () => {
        await p.open();
        await p.start([i]);
      },
      false,
      activity,
    );
    button(
      row,
      p.c.enrolled.includes(i.id)
        ? "Remove from daily review"
        : "Add to daily review",
      () => toggle([i.id]),
      false,
      activity,
    );
  }
  button(
    page,
    tasks.every((i) => p.c.enrolled.includes(i.id))
      ? "Remove both from daily review"
      : "Add both to daily review",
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
    if (f) {
      const saved = await p.app.vault.process(f, (md) =>
        md === old ? result.proposed : md,
      );
      if (saved !== result.proposed) {
        new Notice(
          guides[n][0] +
            " changed during the update. Run Install or update handbook again.",
        );
        continue;
      }
    } else await p.store.write(path, result.proposed);
    changes++;
  }
  new Notice(
    changes
      ? changes === 1
        ? "Installed or updated 1 handbook guide."
        : `Installed or updated ${changes} handbook guides.`
      : "No guides changed.",
  );
  if (!conflicts.length) return;
  const m = dialog(p.app, "Compare handbook versions");
  for (const c of conflicts) {
    const section = el(m.contentEl, "section");
    const done = () => {
      section.remove();
      if (!m.contentEl.children.length) m.close();
    };
    el(section, "h3", guides[c.n][0]);
    if (!c.canReplace) {
      el(
        section,
        "p",
        "PACER could not identify the guide section. This note is unchanged. Check that the guide marker and Personal annotations heading are still in place.",
      );
      continue;
    }
    el(
      section,
      "p",
      "Using PACER’s version replaces your edits to the guide. Either choice keeps your notes under Personal annotations.",
    );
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
    el(
      row,
      "p",
      "Your version\n" +
        (a.slice(start, a.length - end).join("\n") || "(No text here)"),
    );
    el(
      row,
      "p",
      "PACER’s version\n" +
        (b.slice(start, b.length - end).join("\n") || "(No text here)"),
    );
    button(section, "Keep my version", done, false, guides[c.n][0]);
    button(
      section,
      "Use PACER’s version",
      async () => {
        await p.app.vault.process(c.f, (md) => {
          if (md !== c.old)
            throw Error(
              "This guide changed while you were comparing it. Run Install or update handbook again.",
            );

          return c.proposed;
        });
        done();
      },
      false,
      guides[c.n][0],
    );
  }
}
export async function help(p: Pacer, n: number) {
  if (!p.store.file(guidePath(n))) {
    const m = dialog(p.app, "Install PACER handbook?");
    el(
      m.contentEl,
      "p",
      `Install ${guides.length} linked guides in ${handbook}. Each guide includes a flashcard and an exercise. You choose which activities to add to daily review.`,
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
