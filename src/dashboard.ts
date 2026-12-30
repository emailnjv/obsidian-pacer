import { setIcon } from "obsidian";
import { resolveBook } from "./develop";
import { integrationPanel } from "./integration-ui";
import type Pacer from "./main";
import { day, stages } from "./core";
import { button, dialog, el, input, pages } from "./ui";
import { modes, batchSize } from "./plan";

export async function dashboard(
  p: Pacer,
  page: HTMLElement,
  library: Awaited<ReturnType<Pacer["library"]>>,
  panel: HTMLElement,
  searches: Map<string, string>,
) {
  const { deck, data, pools, queue } = library;
  const { notes: items, history: h } = data;
  integrationPanel(p, panel, data);
  button(panel, "Browse cards", () => {
    const m = dialog(p.app, "Flashcards");
    const query = input(m.contentEl, "Find a question");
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
          button(row, card.guide === undefined ? "Edit" : "Guide", () => {
            m.close();
            return p.source({ ...card, path: card.card!.file });
          });
        },
      );
      if (!rows.children.length)
        el(
          rows,
          "p",
          "No matching cards. Create one from a review or a selection.",
        );
    };
    query.oninput = render;
    render();
  });
  if (!p.session)
    el(
      panel,
      "small",
      queue.length
        ? p.c.minutes + " min target · " + queue.length + " activities"
        : "All caught up. Browse a note below or return later.",
    );
  el(page, "h2", "Independent activities");
  const grid = el(page, "div", "", "pacer-grid");
  modes.forEach((name, n) => {
    const b = button(grid, "", () =>
      p.start(pools[n].slice(0, batchSize).map((i) => ({ ...i, mode: name }))),
    );
    setIcon(
      el(b, "span"),
      ["layers", "compass", "pencil", "link", "sprout", "tags", "languages"][n],
    );
    el(b, "span", name);
    el(b, "strong", String(pools[n].length));
    b.disabled = !pools[n].length;
  });
  for (const section of p.c.sections) {
    if (section === "Progress") {
      el(page, "h2", "Last seven days");
      const recent = h.filter((e) => e.at > Date.now() - 7 * day);
      const rated = recent.filter((e) => e.grade);
      el(
        page,
        "p",
        new Set(recent.filter((e) => !e.grade).map((e) => e.target)).size +
          " sources reviewed · " +
          rated.length +
          (rated.length === 1 ? " answer · " : " answers · ") +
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
    el(page, "h2", section);
    const filter = input(page, "Find an eligible note", searches.get(section));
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
            button(row, i.unmatched + " unmatched", () => resolveBook(p, i));
          button(row, "Review", () => p.start([i]));
        }
        if (matches.length > limit) {
          const b = button(results, "Show more", () => {
            b.remove();
            limit += 6;
            more();
          });
        }
      };
      more();
      if (!results.children.length) el(results, "small", "No matching notes.");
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
  const mins = input(page, "Time target in minutes", String(c.minutes));
  mins.onchange = () => {
    c.minutes = Math.min(240, Math.max(1, Number(mins.value) || 20));
    void p.saveData(c);
  };
  el(
    page,
    "p",
    "Relative time shares. Set a share to zero to skip that activity in daily sessions.",
  );
  modes.forEach((name, n) => {
    const weight = input(page, name, String(c.weights[n]));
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
      el(row, "span", name);
      const n = c.sections.indexOf(name);
      const save = async () => {
        await p.saveData(c);
        draw();
      };
      if (n > 0)
        button(row, "Move up", () => {
          c.sections.splice(n, 1);
          c.sections.splice(n - 1, 0, name);
          return save();
        });
      button(row, n < 0 ? "Show" : "Hide", () => {
        if (n < 0) c.sections.push(name);
        else c.sections.splice(n, 1);
        return save();
      });
    }
  }
  draw();
}
