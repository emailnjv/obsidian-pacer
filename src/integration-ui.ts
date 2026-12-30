import { scheduledMeaning, matchesMeaning } from "./vocabulary";
import { Notice, type TFile } from "obsidian";
import type Pacer from "./main";
import { button, count, dialog, el, input, link, select, pages } from "./ui";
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
  const m = dialog(p.app, "Upgrade matches"),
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
  status.setAttribute("role", "status");
  const totals = () => {
    status.textContent =
      selected.size +
      " selected · " +
      (data.pending.length - selected.size) +
      " unresolved · " +
      data.aliases.size +
      " linked · " +
      count(newCount, "new passage") +
      " · " +
      count(data.errors.length, "issue");
  };
  totals();
  el(
    box,
    "p",
    data.pending.length
      ? "Match earlier reviews to the same Literature passages. PACER preselects likely matches. Check each one and choose Leave unresolved if unsure."
      : "No earlier reviews need matching.",
  );
  if (data.pending.length)
    el(
      box,
      "p",
      "Choose Apply selected matches to save selections across all pages in batches of 50. Completed batches stay saved if you stop. Your reviews, reflections and flashcards stay intact.",
    );
  el(
    box,
    "small",
    count(data.works.length, "Workday source") +
      " · " +
      count(data.words.length, "defined meaning"),
  );
  el(
    box,
    "small",
    "Excluded folders · " +
      (p.c.exclude || "None") +
      " · Excluded tags · " +
      (p.c.block || "None"),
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
            throw Error(
              "A source changed. Reopen Upgrade matches to check the remaining selections.",
            );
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
  if (data.errors.length) el(box, "h3", "Issues to check");
  pages(
    box,
    data.errors,
    (message) => el(box, "p", message),
    "Show more issues",
  );
  const targets = data.notes.filter((i) => i.reading);
  pages(
    box,
    data.pending,
    (row) => {
      const section = el(box, "section", "", "pacer-panel");
      el(section, "p", row.label);
      if (row.conflict)
        el(
          section,
          "small",
          "Earlier matches disagree. Compare the passages before choosing one.",
        );
      if (row.path)
        button(
          section,
          "Open earlier work",
          () => p.openPath(row.path!),
          false,
          row.label,
        );
      const label = el(section, "p");
      const describe = (i: Item) =>
        i.title +
        " · Account " +
        i.reading!.account +
        " · Source " +
        i.book +
        " · Highlight " +
        i.reading!.annotation;
      const set = (i?: Item) => {
        if (i) selected.set(row, i);
        else selected.delete(row);
        label.textContent = i ? "Selected · " + describe(i) : "Unresolved";
        totals();
      };
      set(row.suggested);
      button(section, "Leave unresolved", () => set(), false, row.label);
      button(
        section,
        "Choose a passage",
        () => {
          const pick = dialog(p.app, "Choose a passage");
          el(pick.contentEl, "p", row.label);
          const search = input(
            pick.contentEl,
            "Search by account, ID or passage text",
          );
          const list = el(pick.contentEl, "div");
          const show = () => {
            list.replaceChildren();
            const q = search.value.toLowerCase();
            const choices = q
              ? targets.filter((i) =>
                  [
                    i.title,
                    i.reading?.account,
                    i.book,
                    i.reading?.annotation,
                    i.reading?.original ?? i.text,
                  ]
                    .join(" ")
                    .toLowerCase()
                    .includes(q),
                )
              : row.choices;
            if (!choices.length)
              el(
                list,
                "p",
                q
                  ? "No passages match this search."
                  : "No suggestions. Search all Literature passages above.",
              );
            pages(
              list,
              choices,
              (i) => {
                el(list, "p", describe(i));
                el(list, "p", i.reading?.original ?? i.text);
                button(list, "Open note", () => p.source(i), false, i.title);
                button(
                  list,
                  "Select this passage",
                  () => {
                    set(i);
                    pick.close();
                  },
                  false,
                  i.title,
                );
              },
              "Show more passages",
            );
          };
          search.oninput = show;
          show();
        },
        false,
        row.label,
      );
    },
    "Show more matches",
  );
}
async function savedSource(p: Pacer, file: TFile) {
  const item = p.store.describe(file, p.c);
  const { fm, body } = split(await p.app.vault.read(file), p.store.codec);
  const source = workSource(file.path, fm);
  if (!source || !permitted(item.path, item.tags, p.c))
    throw Error(
      "Select text in a saved Workday note and check your PACER exclusions.",
    );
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
    throw Error(
      "The excerpt changed or appears more than once. Check the source and select it again.",
    );
}
async function existing(p: Pacer, row: Candidate, replace?: Item) {
  const data = await p.catalog.get(p.c);
  const matches = (data.approved.get(row.excerpt) ?? []).filter(
    (i) => i.id !== replace?.id,
  );
  if (!matches.length) return false;
  if (matches.length === 1) {
    await p.source(matches[0]);
    new Notice("Opened the existing work insight for this excerpt.");
  } else {
    const m = dialog(p.app, "Choose an existing work insight");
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
      replace ? "Compare excerpts" : "Approve work insight",
    ),
    box = m.contentEl;
  if (replace) {
    el(box, "h3", "Saved excerpt");
    el(box, "small", replace.title);
    el(box, "p", replace.insight!.original, "pacer-preview");
    el(box, "h3", "Proposed excerpt");
  }
  el(box, "small", [row.source.path, row.section].filter(Boolean).join(" · "));
  el(box, "p", row.text, "pacer-preview");
  el(
    box,
    "p",
    replace
      ? "Updating replaces the saved excerpt and its source link. Your interpretation and connections stay intact."
      : `Approval creates a note in ${workFolder}. The Workday note stays unchanged.`,
  );
  const name = replace
    ? undefined
    : input(
        box,
        "Note title (up to 100 characters)",
        row.text
          .slice(0, 68)
          .replace(/[\\/:*?"<>|#^[\]{}%]/g, " ")
          .trim()
          .replace(/[. ]+$/, "") || "Work insight",
      );
  if (name) name.required = true;
  const kind = replace
    ? undefined
    : select(box, "PACER type", ["Unclassified", ...types]);
  button(box, "Open source", () =>
    p.openPath(row.source.path, row.section, row.anchor),
  );
  button(
    box,
    replace ? "Update excerpt and source link" : "Approve and create note",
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
          new Notice("Work insight updated.");
        } else {
          const title = name!.value.trim();
          if (!title || title.length > 100)
            throw Error("Enter a note title with 1 to 100 characters.");
          if (/[\x00-\x1f]/.test(title))
            throw Error("Use plain text on one line for the title.");
          const invalid = title.match(/[\\/:*?"<>|#^[\]{}%]/);
          if (invalid)
            throw Error("Remove “" + invalid[0] + "” from the note title.");
          if (title.endsWith("."))
            throw Error("Remove the period at the end of the note title.");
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
    replace ? "Compare or reconnect" : "Workday suggestions",
  );
  const box = m.contentEl;
  el(
    box,
    "p",
    replace
      ? `Choose an excerpt to compare with “${replace.title}” before updating its source.`
      : "Only approved suggestions become work insights. Choose Dismiss to hide an excerpt from future suggestions.",
  );
  const query = input(box, "Search source paths and excerpts");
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
        query.value
          ? "No excerpts match this search."
          : replace
            ? "No excerpts to compare. Check the source note and Workday discovery settings."
            : "No suggestions. To add an excerpt, select saved text in a Workday note and run Review Workday selection.",
      );
    pages(
      list,
      matches,
      (row) => {
        const wrap = el(list, "section", "", "pacer-panel");
        const context = row.source.path + " · " + row.text.slice(0, 80);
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
          context,
        );
        if (!replace)
          button(
            wrap,
            "Dismiss",
            async () => {
              await saveDecisions(p, [
                decision("suggestion:" + row.excerpt, "dismiss"),
              ]);
              data = await p.catalog.get(p.c);
              render();
              p.refresh();
            },
            false,
            context,
          );
      },
      "Show more excerpts",
    );
  };
  query.oninput = render;
  render();
}
export function integrationPanel(p: Pacer, box: HTMLElement, data: Snapshot) {
  const row = el(box, "div", "", "pacer-row");
  button(row, "Workday suggestions · " + data.inbox.length, () =>
    inbox(p, data),
  );
  button(row, "Vocabulary list · " + data.words.length, () => {
    const m = dialog(p.app, "Vocabulary list");
    el(
      m.contentEl,
      "p",
      "The dashboard count includes all defined meanings. The Vocabulary activity shows only new and due meanings. Each meaning has its own schedule.",
    );
    const toggles = el(m.contentEl, "div", "", "pacer-row");
    const checkbox = (
      box: HTMLElement,
      label: string,
      value: boolean,
      change: (checked: boolean) => void,
    ) => {
      const node = el(el(box, "label", label), "input");
      node.type = "checkbox";
      node.checked = value;
      node.onchange = () => change(node.checked);
    };
    const save = async () => {
      try {
        await p.saveData(p.c);
        p.refresh();
        draw();
      } catch {
        new Notice("Could not save vocabulary preferences.");
      }
    };
    el(
      m.contentEl,
      "small",
      "Daily defaults apply to meanings without an individual choice. Migrated terms start enrolled.",
    );
    for (const [key, label] of [
      ["general", "General vocabulary"],
      ["technical", "Technical terminology"],
      ["domain", "Domain concepts"],
    ] as const) {
      checkbox(toggles, label, p.c.vocabularyDefaults[key], (checked) => {
        p.c.vocabularyDefaults[key] = checked;
        void save();
      });
    }
    const query = input(m.contentEl, "Search by word or language");
    const domains = [
      ...new Set(
        [...data.words, ...data.missing].flatMap((i) => i.word?.domains ?? []),
      ),
    ].sort();
    const domain = select(m.contentEl, "Domain", ["All domains", ...domains]);
    const selected = new Set<string>();
    const matching = () =>
      data.words.filter((i) =>
        matchesMeaning(
          i,
          query.value,
          domain.selectedIndex > 0 ? domain.value : "",
        ),
      );
    const start = (set: Item[]) => {
      if (!set.length) {
        new Notice("Choose at least one defined meaning.");
        return;
      }
      m.close();
      return p.start(set);
    };
    const controls = el(m.contentEl, "div", "", "pacer-row");
    const chosen = button(controls, "Practise selected", () =>
      start(matching().filter((i) => selected.has(i.id))),
    );
    button(controls, "Practise all matches", () => start(matching()));
    const countSelected = () => {
      chosen.textContent =
        "Practise selected · " +
        matching().filter((i) => selected.has(i.id)).length;
    };

    const list = el(m.contentEl, "div");
    const draw = () => {
      list.replaceChildren();
      countSelected();
      const term = query.value.trim().toLowerCase();
      for (const [title, items] of [
        ["Needs a definition", data.missing],
        ["Defined meanings", data.words],
      ] as const) {
        const matches = items.filter((i) =>
          matchesMeaning(i, term, domain.selectedIndex > 0 ? domain.value : ""),
        );
        if (!matches.length) continue;
        el(list, "h3", title + " · " + matches.length);
        pages(
          list,
          matches,
          (i) => {
            const line = el(list, "section", "", "pacer-panel");
            el(line, "strong", i.title);
            if (i.card) {
              const actions = el(line, "div", "", "pacer-row");
              checkbox(
                actions,
                "Select for practice",
                selected.has(i.id),
                (checked) => {
                  if (checked) selected.add(i.id);
                  else selected.delete(i.id);
                  countSelected();
                },
              );
              checkbox(
                actions,
                "Daily review",
                scheduledMeaning(i, p.c),
                (checked) => {
                  p.c.vocabularyOverrides[i.id] = checked;
                  void save();
                },
              );
              if (Object.hasOwn(p.c.vocabularyOverrides, i.id))
                button(actions, "Reset choice", () => {
                  delete p.c.vocabularyOverrides[i.id];
                  return save();
                });
              if (i.word?.domains?.length)
                el(line, "small", i.word.domains.join(" · "));
              el(
                line,
                "p",
                [
                  i.word?.hint,
                  i.notice,
                  i.card.due
                    ? "Due " + new Date(i.card.due).toLocaleDateString()
                    : "New",
                ]
                  .filter(Boolean)
                  .join(" · "),
              );
              button(
                line,
                "Review now",
                () => {
                  m.close();
                  return p.start([i]);
                },
                false,
                i.title,
              );
            }
            button(line, "Open word note", () => p.source(i), false, i.title);
            if (i.url)
              link(
                line,
                i.card ? "Open in BookOrbit" : "Add definition in BookOrbit",
                i.url,
                i.title,
              );
          },
          "Show more meanings",
        );
      }
      if (!list.children.length)
        el(
          list,
          "p",
          term
            ? "No meanings match this search."
            : "No active meanings. Sync your vocabulary with BookOrbit Literature.",
        );
    };
    query.oninput = draw;
    domain.onchange = draw;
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
    button(
      page,
      "Earlier work",
      () => p.openPath(file, "", anchor),
      false,
      path,
    );
  }
  const w = i.insight;
  if (w?.path)
    button(page, "Open Workday note", () =>
      p.openPath(w.path!, w.section, w.anchor),
    );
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
    "Enter section headings separated by commas. Clear a field to stop automatic suggestions for that kind of note. You can still run Review Workday selection on saved text.",
  );
  el(
    page,
    "small",
    "PACER checks the default daily folder for suggestions even when whole daily notes are excluded. Excluded tags, other excluded folders and individual exclusions still apply.",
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
  const m = dialog(p.app, "Rebuilding learning index");
  const message = el(m.contentEl, "p", "Checking saved notes…");
  message.setAttribute("role", "status");
  let cancelled = false;
  const wait = window.setInterval(() => {
    const progress = p.catalog.progress
      ? "Checking saved notes · " + p.catalog.progress
      : "Checking saved notes…";
    if (message.textContent !== progress) message.textContent = progress;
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
        "Learning index rebuilt. " +
          count(data.notes.length, "note or passage", "notes and passages") +
          " · " +
          count(data.words.length, "defined meaning") +
          " · " +
          count(data.errors.length, "issue"),
      );
  } catch (e) {
    if (!cancelled) throw e;
  } finally {
    window.clearInterval(wait);
    m.close();
  }
  if (!cancelled) p.refresh();
}
