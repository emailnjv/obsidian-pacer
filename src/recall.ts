import { rememberPassage } from "./develop";
import { Notice } from "obsidian";
import { block, cloze, parseCards, ratings, schedule } from "./cards";
import { eligible, root, under, type EventRow, type Item } from "./core";
import type Pacer from "./main";
import { button, dialog, el, input, link, select } from "./ui";

const folder = root + "/Flashcards/";
export async function cards(p: Pacer, notes: Item[], h: EventRow[]) {
  const result: Item[] = [];
  for (const f of p.store.vault
    .getMarkdownFiles()
    .filter((f) => under(f.path, folder.slice(0, -1)))) {
    const md = await p.store.read(f.path);
    const ref = md.match(/^Source: \[\[([^\]|]+)/m)?.[1];
    const source = ref && p.app.metadataCache.getFirstLinkpathDest(ref, f.path);
    if (!source) continue;
    const origin = p.store.describe(source, p.c);
    if (!eligible(origin.path, origin.tags, p.c)) continue;
    const i = notes.find((n) => n.id === origin.id);
    if (!i) continue;
    for (const card of parseCards(md)) {
      const plan = schedule(card.id, h);
      const passage = card.passage
        ? notes.find((n) => n.passage === card.passage)
        : undefined;

      result.push({
        ...(passage ?? i),
        id: card.id,
        url: passage?.url ?? card.url ?? i.url,
        passage: card.passage,
        card: { ...card, ...plan, file: f.path },
      });
    }
  }

  return result.sort((a, b) => a.card!.due - b.card!.due);
}
export function compose(
  p: Pacer,
  i: Item,
  selection = "",
  answer = "",
  question = "",
) {
  const m = dialog(p.app, "Create flashcard");
  const page = m.contentEl;
  const mode = select(page, "Style", ["Question and answer", "Cloze"]);
  const q = input(
    page,
    "Question or complete cloze sentence",
    question || selection,
    true,
  );
  const a = input(page, "Answer or exact words to hide", answer, true);
  const preview = el(page, "p");
  const update = () => {
    preview.textContent =
      mode.selectedIndex && a.value
        ? q.value.replaceAll(a.value, "[…]")
        : q.value;
  };
  mode.onchange = q.oninput = a.oninput = update;
  update();
  button(
    page,
    "Save card",
    async () => {
      const content = block(
        crypto.randomUUID(),
        mode.selectedIndex ? cloze(q.value, a.value) : q.value,
        a.value,
        i.url,
        i.passage,
      );
      const source = p.store.file(i.path);
      if (!source) throw Error("Open the source note first.");
      await rememberPassage(p, i);
      const existing = p.store.vault
        .getMarkdownFiles()
        .find(
          (f) =>
            f.path.startsWith(folder) &&
            p.app.metadataCache
              .getFileCache(f)
              ?.links?.some(
                (l) =>
                  l.position.start.line === 0 &&
                  p.app.metadataCache.getFirstLinkpathDest(l.link, f.path)
                    ?.path === i.path,
              ),
        );
      const path =
        existing?.path ?? folder + i.path.slice(0, -3) + " - Cards.md";
      const header = "Source: [[" + i.path.slice(0, -3) + "]]\n";
      await p.store.write(path, (existing ? "" : header) + content, !!existing);
      m.close();
      new Notice("Card saved");
      if (!p.focus) p.refresh();
    },
    true,
  );
}
export function recall(p: Pacer, page: HTMLElement, i: Item) {
  const c = i.card!;
  el(page, "p", c.q, "pacer-prompt");
  const reveal = button(
    page,
    "Reveal answer",
    () => {
      reveal.remove();
      el(page, "p", c.a, "pacer-panel");
      const row = el(page, "div");
      ratings.forEach((r, n) =>
        button(
          row,
          r,
          () =>
            p.finish(i, r, {
              grade: (n + 1) as EventRow["grade"],
              round: c.round,
            }),
          n === 2,
        ),
      );
      button(page, "Preview source", async () => {
        const m = dialog(p.app, i.title);
        el(m.contentEl, "p", await p.store.body(i));
      });
      button(page, "Open source", () => p.source(i));
      button(page, "Edit companion", () => p.source({ ...i, path: c.file }));
      if (i.url) link(page, "Open in BookOrbit", i.url);
    },
    true,
  );
}
