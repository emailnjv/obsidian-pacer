import { Notice, type TFile } from "obsidian";
import type Pacer from "./main";
import { button, dialog, el, input, link, select, pages } from "./ui";
import { permitted, types, type Item, type Kind } from "./core";
import { tick, type Snapshot } from "./catalog";
import { split } from "./literature";
import {
  discover,
  selection,
  workFolder,
  workMarkdown,
  workSource,
  type Candidate,
} from "./workday";
import { guarded, saveDecisions, decision } from "./writing";
import type { Decision, Match } from "./migration";

function stamp(p: Pacer, path?: string) {
  if (!path) return "";
  const f = p.store.file(path);
  return f ? f.stat.mtime + ":" + f.stat.size : "missing";
}
export async function preview(p: Pacer) {
  const data = await p.catalog.get(p.c);
  const m = dialog(p.app, "Review upgrade matches"),
    box = m.contentEl;
  const selected = new Map<Match, Item>();
  const versions = new Map<string, string>();
  for (const match of data.pending) {
    if (match.suggested) selected.set(match, match.suggested);
    if (match.path) versions.set(match.path, stamp(p, match.path));
  }
  for (const item of data.notes)
    if (item.reading) {
      versions.set(item.path, stamp(p, item.path));
      if (item.reading.collection)
        versions.set(
          item.reading.collection,
          stamp(p, item.reading.collection),
        );
    }
  const newCount = data.notes.filter(
    (i) => i.reading && !data.events.has(i.id),
  ).length;
  const status = el(box, "p");
  const totals = () => {
    status.textContent =
      selected.size +
      " selected · " +
      (data.pending.length - selected.size) +
      " unresolved · " +
      data.aliases.size +
      " linked · " +
      newCount +
      " new passages · " +
      data.errors.length +
      " issues";
  };
  totals();
  el(
    box,
    "p",
    "Only selected links will be saved. Existing reviews, reflections and card IDs stay intact. Daily notes are checked separately for suggestions. Review your excluded tags and folders before importing.",
  );
  el(
    box,
    "small",
    data.works.length +
      " Workday sources · " +
      data.words.length +
      " active meanings · Excluded folders " +
      (p.c.exclude || "none") +
      " · Blocked tags " +
      (p.c.block || "none"),
  );
  const apply = button(
    box,
    "Apply selected matches",
    async () => {
      const choices = [...selected];
      if (!choices.length) throw Error("Choose at least one match.");
      for (let n = 0; n < choices.length; n += 50) {
        const current = await p.catalog.get(p.c);
        const pending = new Map(current.pending.map((x) => [x.from, x]));
        const batch: Decision[] = [];
        for (const [row, target] of choices.slice(n, n + 50)) {
          if (current.aliases.get(row.from) === target.id) continue;
          const next = pending.get(row.from);
          const currentItem = current.byId.get(target.id);
          if (
            !next ||
            !currentItem ||
            currentItem.path !== target.path ||
            JSON.stringify(next.replaces) !== JSON.stringify(row.replaces) ||
            [row.path, target.path, target.reading?.collection].some(
              (path) => path && stamp(p, path) !== versions.get(path),
            )
          )
            throw Error("Sources changed. Reopen the preview to continue.");
          batch.push(decision(row.from, target.id, row.replaces));
        }
        if (batch.length) await saveDecisions(p, batch);
        status.textContent =
          Math.min(n + 50, choices.length) +
          " of " +
          choices.length +
          " checked";
        await tick();
        if (!status.isConnected) break;
      }
      m.close();
      p.refresh();
    },
    true,
  );
  apply.hidden = !data.pending.length;
  pages(box, data.errors, (message) => el(box, "p", message));
  const targets = data.notes.filter((i) => i.reading);
  pages(box, data.pending, (row) => {
    const section = el(box, "section", "", "pacer-panel");
    el(section, "p", row.label);
    if (row.conflict)
      el(
        section,
        "small",
        "Conflicting mappings. Choose after comparing the sources.",
      );
    if (row.path)
      button(section, "Open earlier work", () => p.openPath(row.path!));
    const label = el(section, "p");
    const describe = (i: Item) =>
      i.title +
      " · " +
      i.reading!.account +
      " · " +
      i.book +
      " / " +
      i.reading!.annotation;
    const set = (i?: Item) => {
      if (i) selected.set(row, i);
      else selected.delete(row);
      label.textContent = i ? describe(i) : "Leave unresolved";
      totals();
    };
    set(row.suggested);
    button(section, "Leave unresolved", () => set());
    button(section, "Compare and link", () => {
      const pick = dialog(p.app, "Choose the same passage");
      const search = input(pick.contentEl, "Find by account, ID, or text");
      const list = el(pick.contentEl, "div");
      const show = () => {
        list.replaceChildren();
        const q = search.value.toLowerCase();
        const choices = q
          ? targets.filter((i) =>
              (describe(i) + " " + i.reading?.original)
                .toLowerCase()
                .includes(q),
            )
          : row.choices;
        pages(list, choices, (i) => {
          el(list, "p", describe(i));
          el(list, "p", i.reading?.original ?? i.text);
          button(list, "Open", () => p.source(i));
          button(list, "Link this passage", () => {
            set(i);
            pick.close();
          });
        });
      };
      search.oninput = show;
      show();
    });
  });
}
async function savedSource(p: Pacer, file: TFile) {
  const item = p.store.describe(file, p.c);
  const { fm, body } = split(await p.app.vault.read(file), p.store.codec);
  const source = workSource(file.path, fm);
  if (!source || !permitted(item.path, item.tags, p.c))
    throw Error("Choose a saved Workday note permitted by PACER.");
  return { source, body };
}
export async function sendSelection(p: Pacer, file: TFile, text: string) {
  const { source, body } = await savedSource(p, file);
  const row = await selection(
    source,
    body,
    text,
    await discover(source, body, p.c),
  );
  await approve(p, row, undefined, text);
}
async function validate(p: Pacer, row: Candidate, selected?: string) {
  const file = p.store.file(row.source.path);
  if (!file) throw Error("Source moved. Reopen the suggestion.");
  const { source, body } = await savedSource(p, file);
  const rows = await discover(source, body, p.c);
  const matches = selected
    ? [await selection(source, body, selected, rows)]
    : rows.filter(
        (r) => r.excerpt === row.excerpt && r.section === row.section,
      );
  if (
    matches.length !== 1 ||
    matches[0].excerpt !== row.excerpt ||
    matches[0].anchor !== row.anchor
  )
    throw Error("Source changed or ambiguous. Check the passage again.");
}
async function existing(p: Pacer, row: Candidate, replace?: Item) {
  const data = await p.catalog.get(p.c);
  const matches = (data.approved.get(row.excerpt) ?? []).filter(
    (i) => i.id !== replace?.id,
  );
  if (!matches.length) return false;
  if (matches.length === 1) await p.source(matches[0]);
  else {
    const m = dialog(p.app, "Several insights match this passage");
    for (const i of matches) button(m.contentEl, i.path, () => p.source(i));
  }
  return true;
}
async function approve(
  p: Pacer,
  row: Candidate,
  replace?: Item,
  selected?: string,
) {
  if (await existing(p, row, replace)) return;
  const m = dialog(
      p.app,
      replace ? "Compare work insight" : "Approve work insight",
    ),
    box = m.contentEl;
  el(box, "small", row.source.path + " · " + row.section);
  if (replace) el(box, "p", "Saved excerpt\n" + replace.insight!.original);
  el(box, "p", row.text, "pacer-preview");
  const name = replace
    ? undefined
    : input(
        box,
        "Insight title",
        row.text
          .slice(0, 68)
          .replace(/[\\/:*?"<>|#^[\]{}%]/g, " ")
          .trim()
          .replace(/[. ]+$/, "") || "Work insight",
      );
  const kind = replace
    ? undefined
    : select(box, "Classification", ["Unclassified", ...types]);
  button(box, "Open source", () =>
    p.openPath(row.source.path, row.section, row.anchor),
  );
  button(
    box,
    replace ? "Accept excerpt and link" : "Approve and create note",
    async () => {
      if (p.saving.has(row.excerpt))
        throw Error("Already saving this passage.");
      p.saving.add(row.excerpt);
      try {
        if (await existing(p, row, replace)) {
          m.close();
          return;
        }
        await validate(p, row, selected);
        if (replace) {
          await guarded(p, replace, (raw) =>
            workMarkdown(
              p.store.codec,
              row,
              replace.id.slice(5),
              replace.title,
              undefined,
              raw,
            ),
          );
        } else {
          const title = name!.value.trim();
          if (
            !title ||
            title.length > 100 ||
            /[\\/:*?"<>|#^[\]{}%\x00-\x1f]/.test(title) ||
            title.endsWith(".")
          )
            throw Error("Choose a short, valid note title.");
          const path =
            workFolder + "/" + title + " - " + row.excerpt.slice(0, 10) + ".md";
          const content = workMarkdown(
            p.store.codec,
            row,
            crypto.randomUUID(),
            title,
            kind!.selectedIndex ? (kind!.value as Kind) : undefined,
          );
          await p.store.write(path, content);
          p.catalog.invalidate(path);
          await p.openPath(path);
        }
        m.close();
        p.refresh();
      } finally {
        p.saving.delete(row.excerpt);
      }
    },
    true,
  );
}
export function inbox(p: Pacer, data: Snapshot, replace?: Item) {
  const m = dialog(
    p.app,
    replace ? "Reconnect an insight" : "Workday suggestions",
  );
  const box = m.contentEl;
  const query = input(box, "Filter by source or passage");
  const list = el(box, "div");
  const render = () => {
    list.replaceChildren();
    const original = replace?.insight;
    const rows = original
      ? data.works
          .flatMap((w) => w.rows)
          .sort(
            (a, b) =>
              Number(b.source.id === original.source) -
              Number(a.source.id === original.source),
          )
      : data.inbox;
    const matches = rows.filter((r) =>
      (r.source.path + " " + r.text)
        .toLowerCase()
        .includes(query.value.toLowerCase()),
    );
    if (!matches.length)
      el(
        list,
        "p",
        "No matching passages. Select saved text in a Workday note and use Send selection to PACER.",
      );
    pages(list, matches, (row) => {
      const wrap = el(list, "section", "", "pacer-panel");
      el(wrap, "small", row.source.path + " · " + row.section);
      el(wrap, "p", row.text);
      button(
        wrap,
        replace ? "Compare" : "Review suggestion",
        async () => {
          m.close();
          await approve(p, row, replace);
        },
        true,
      );
      if (!replace)
        button(wrap, "Dismiss", async () => {
          await saveDecisions(p, [
            decision("suggestion:" + row.excerpt, "dismiss"),
          ]);
          data = await p.catalog.get(p.c);
          render();
          p.refresh();
        });
    });
  };
  query.oninput = render;
  render();
}
export function integrationPanel(p: Pacer, box: HTMLElement, data: Snapshot) {
  const row = el(box, "div", "", "pacer-row");
  button(row, "Workday · " + data.inbox.length, () => inbox(p, data));
  button(row, "Vocabulary · " + data.words.length, () => {
    const m = dialog(p.app, "Vocabulary");
    const query = input(m.contentEl, "Find a term");
    const list = el(m.contentEl, "div");
    const draw = () => {
      list.replaceChildren();
      for (const [title, items] of [
        ["Needs a definition", data.missing],
        ["Saved meanings", data.words],
      ] as const) {
        el(list, "h3", title + " · " + items.length);
        pages(
          list,
          items.filter((i) =>
            i.title.toLowerCase().includes(query.value.toLowerCase()),
          ),
          (i) => {
            const line = el(list, "section", "", "pacer-panel");
            el(line, "strong", i.title);
            el(
              line,
              "p",
              [
                i.word?.hint,
                i.notice,
                i.card?.due ? new Date(i.card.due).toLocaleDateString() : "",
              ]
                .filter(Boolean)
                .join(" · "),
            );
            if (i.card)
              button(line, "Practice now", () => {
                m.close();
                return p.start([i]);
              });
            button(line, "Open word", () => p.source(i));
            if (i.url) link(line, "BookOrbit", i.url);
          },
        );
      }
    };
    query.oninput = draw;
    draw();
  });
  if (data.missing.length)
    el(
      box,
      "small",
      data.missing.length === 1
        ? "One meaning needs a definition."
        : data.missing.length + " meanings need a definition.",
    );
  button(row, "Upgrade matches · " + data.pending.length, () => preview(p));
  if (data.errors.length)
    el(
      box,
      "p",
      (data.errors.length === 1
        ? "One issue"
        : data.errors.length + " issues") +
        ". Open Upgrade matches for details.",
    );
}
export function originActions(p: Pacer, page: HTMLElement, i: Item) {
  const r = i.reading;
  if (r?.collection)
    button(page, "Original highlight", () =>
      p.openPath(r.collection!, "", "bo-" + r.annotation),
    );
  for (const path of [
    ...(r?.earlier ?? []),
    ...(r?.companion ? [r.companion] : []),
  ]) {
    const [file, anchor] = path.split("#^");
    button(page, "Earlier work", () => p.openPath(file, "", anchor));
  }
  const w = i.insight;
  if (w?.path)
    button(page, "Work source", () => p.openPath(w.path!, w.section, w.anchor));
  if (w)
    button(page, "Compare or reconnect", async () =>
      inbox(p, await p.catalog.get(p.c), i),
    );
}
export function discoverySettings(p: Pacer, page: HTMLElement) {
  el(page, "h2", "Workday discovery");
  el(
    page,
    "p",
    "Saved headings, separated by commas. Clear a field to disable it. Only approved excerpts enter review. Daily discovery runs separately from whole-note exclusions. Block tags and individual exclusions still apply.",
  );
  for (const key of Object.keys(
    p.c.discovery,
  ) as (keyof typeof p.c.discovery)[]) {
    const field = input(
      page,
      key[0].toUpperCase() + key.slice(1) + " headings",
      p.c.discovery[key],
    );
    field.onchange = () => {
      p.c.discovery[key] = field.value;
      void p.saveData(p.c);
      p.refresh();
    };
  }
}
export async function rebuild(p: Pacer) {
  const m = dialog(p.app, "Rebuilding PACER index");
  const message = el(m.contentEl, "p", "Checking saved notes…");
  let cancelled = false;
  const wait = window.setInterval(() => {
    message.textContent = p.catalog.progress || "Checking saved notes…";
  }, 150);
  button(m.contentEl, "Cancel", () => {
    cancelled = true;
    p.catalog.cancel();
    m.close();
  });
  try {
    p.catalog.invalidate();
    const data = await p.catalog.get(p.c);
    if (!cancelled)
      new Notice(
        data.notes.length +
          " notes and passages · " +
          data.words.length +
          " meanings · " +
          data.errors.length +
          " issues",
      );
  } catch (e) {
    if (!cancelled) throw e;
  } finally {
    window.clearInterval(wait);
    m.close();
  }
  if (!cancelled) p.refresh();
}
