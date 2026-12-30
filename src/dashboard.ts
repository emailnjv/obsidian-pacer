import { setIcon } from "obsidian";
import { resolveBook } from "./develop";
import { integrationPanel } from "./integration-ui";
import type Pacer from "./main";
import { day, stages } from "./core";
import { button, count, dialog, el, input, pages } from "./ui";
import { modes, batchSize, activityLabel } from "./plan";

const sectionLabels: Record<string, string> = {
  Rediscover: "All notes and passages",
  BookOrbit: "BookOrbit notes and highlights",
  "Slip-box": "Fleeting notes and permanent notes without connections",
  Progress: "Last seven days",
};

export async function dashboard(
  p: Pacer,
  page: HTMLElement,
  library: Awaited<ReturnType<Pacer["library"]>>,
  panel: HTMLElement,
  searches: Map<string, string>,
) {
  const { deck, data, pools } = library;
  const { notes: items, history: h } = data;
  integrationPanel(p, panel, data);
  button(panel, "Browse flashcards", () => {
    const m = dialog(p.app, "Flashcards");
    const query = input(m.contentEl, "Search questions");
    const rows = el(m.contentEl, "div");
    const render = () => {
      rows.replaceChildren();
      pages(
        rows,
        deck.filter((i) =>
          i.card!.q.toLowerCase().includes(query.value.toLowerCase()),
        ),
        (card) => {
          const row = el(rows, "div", "", "pacer-row");
          el(row, "span", card.card!.q);
          el(
            row,
            "small",
            card.card!.due
              ? "Due " + new Date(card.card!.due).toLocaleDateString()
              : "New",
          );
          button(
            row,
            card.guide === undefined ? "Open flashcard note" : "Open guide",
            () => {
              m.close();
              return p.source({ ...card, path: card.card!.file });
            },
            false,
            card.card!.q,
          );
        },
        "Show more flashcards",
      );
      if (!rows.children.length)
        el(
          rows,
          "p",
          deck.length
            ? "No questions match this search."
            : "Create a flashcard during a review or from selected text in a note.",
        );
    };
    query.oninput = render;
    render();
  });
  el(page, "h2", "Choose an activity");
  el(
    page,
    "small",
    p.session
      ? "Finish or end your current session before starting another activity."
      : `Start with up to ${batchSize} new or due items. An item can appear in more than one activity.`,
  );
  const grid = el(page, "div", "", "pacer-grid");
  modes.forEach((name, n) => {
    const b = button(grid, "", () =>
      p.start(pools[n].slice(0, batchSize).map((i) => ({ ...i, mode: name }))),
    );
    setIcon(
      el(b, "span"),
      ["layers", "compass", "pencil", "link", "sprout", "tags", "languages"][n],
    );
    const label = activityLabel(name);
    el(b, "span", label);
    el(b, "strong", String(pools[n].length));
    b.setAttribute(
      "aria-label",
      label + " · " + count(pools[n].length, "item"),
    );
    b.disabled = !pools[n].length;
  });
  for (const section of p.c.sections) {
    const title = sectionLabels[section] ?? section;
    el(page, "h2", title);
    if (section === "Progress") {
      const recent = h.filter((e) => e.at > Date.now() - 7 * day);
      const rated = recent.filter((e) => e.grade);
      el(
        page,
        "p",
        count(
          new Set(recent.filter((e) => !e.grade).map((e) => e.target)).size,
          "item",
        ) +
          " reviewed or snoozed · " +
          count(rated.length, "answer") +
          " rated · " +
          rated.filter((e) => e.grade! > 1).length +
          " recalled",
      );
      continue;
    }
    const group =
      section === "BookOrbit"
        ? items.filter((i) => i.book)
        : section === "Slip-box"
          ? items.filter(
              (i) => i.stage === 0 || (i.stage === 2 && !i.connections),
            )
          : items;
    const filter = input(
      page,
      "Search titles and excerpts",
      searches.get(section),
    );
    filter.setAttribute("aria-label", "Search titles and excerpts · " + title);
    filter.dataset.pacerSection = section;
    const results = el(page, "div");
    const render = () => {
      results.replaceChildren();
      const query = filter.value.toLowerCase();
      const matches = group.filter((i) =>
        (i.title + " " + i.text).toLowerCase().includes(query),
      );
      let limit = 6;
      const more = () => {
        for (const i of matches.slice(limit - 6, limit)) {
          const row = el(results, "div", "", "pacer-row");
          el(row, "span", i.title);
          el(row, "small", i.notice || i.kind || stages[i.stage] || "Note");
          if (i.unmatched)
            button(
              row,
              "Match " + count(i.unmatched, "highlight"),
              () => resolveBook(p, i),
              false,
              i.title,
            );
          button(row, "Review", () => p.start([i]), false, i.title);
        }
        if (matches.length > limit) {
          const b = button(
            results,
            "Show more",
            () => {
              b.remove();
              limit += 6;
              more();
            },
            false,
            title,
          );
        }
      };
      more();
      if (!results.children.length)
        el(
          results,
          "small",
          query
            ? "No notes or passages match this search."
            : section === "Rediscover"
              ? "No notes or passages to review. Check your review rules in PACER settings."
              : "No notes or passages in this section.",
        );
    };
    filter.oninput = () => {
      searches.set(section, filter.value);
      render();
    };
    render();
  }
}

export function customize(p: Pacer, page: HTMLElement) {
  const c = p.c;
  el(page, "h2", "Daily session");
  const mins = input(page, "Target time in minutes (1–240)", String(c.minutes));
  mins.onchange = () => {
    c.minutes = Math.min(240, Math.max(1, Number(mins.value) || 20));
    void p.saveData(c);
  };
  el(
    page,
    "p",
    "Give each activity a share of your time. A share of 2 gets roughly twice as much time as 1. Set a share to 0 to skip it in daily reviews.",
  );
  modes.forEach((name, n) => {
    const weight = input(
      page,
      activityLabel(name) + " share",
      String(c.weights[n]),
    );
    weight.onchange = () => {
      c.weights[n] = Math.max(0, Number(weight.value) || 0);
      void p.saveData(c);
    };
  });
  el(page, "h2", "Dashboard sections");
  const container = el(page, "div");
  function draw() {
    container.replaceChildren();
    for (const name of new Set([
      ...c.sections,
      "Rediscover",
      "BookOrbit",
      "Slip-box",
      "Progress",
    ])) {
      const row = el(container, "div", "", "pacer-row");
      const title = sectionLabels[name] ?? name;
      el(row, "span", title);
      const n = c.sections.indexOf(name);
      const save = async () => {
        await p.saveData(c);
        draw();
      };
      if (n > 0)
        button(
          row,
          "Move up",
          () => {
            c.sections.splice(n, 1);
            c.sections.splice(n - 1, 0, name);
            return save();
          },
          false,
          title,
        );
      button(
        row,
        n < 0 ? "Show" : "Hide",
        () => {
          if (n < 0) c.sections.push(name);
          else c.sections.splice(n, 1);
          return save();
        },
        false,
        title,
      );
    }
  }
  draw();
}
