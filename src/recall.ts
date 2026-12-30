import { rememberPassage } from "./develop";
import { Notice } from "obsidian";
import { block, cloze, parseCards, ratings, schedule } from "./cards";
import {
  byTarget,
  permitted,
  root,
  under,
  type EventRow,
  type Item,
} from "./core";
import type Pacer from "./main";
import { button, dialog, el, link, select } from "./ui";

const folder = root + "/Flashcards/";
export async function cards(
  p: Pacer,
  notes: Item[],
  h: EventRow[],
  aliases = new Map<string, string>(),
  events = byTarget(h),
) {
  const byId = new Map(notes.map((i) => [i.id, i]));
  const passages = new Map(
    notes.filter((i) => i.passage).map((i) => [i.passage, i]),
  );
  const result: Item[] = [];
  const seen = new Set<string>();
  for (const f of p.store.vault
    .getMarkdownFiles()
    .filter((f) => under(f.path, folder.slice(0, -1)))) {
    const md = await p.store.readCards(f);
    const ref = md.match(/^Source: \[\[([^\]|]+)/m)?.[1];
    const source = ref && p.app.metadataCache.getFirstLinkpathDest(ref, f.path);
    const origin = source ? p.store.describe(source, p.c) : undefined;
    if (
      !ref ||
      !permitted(origin?.path ?? ref + ".md", origin?.tags ?? [], p.c)
    )
      continue;
    const i = (origin && byId.get(origin.id)) ??
      origin ?? {
        id: "",
        title: f.basename,
        path: "",
        tags: [],
        text: "",
        stage: 1,
        notice: "Original source unavailable",
      };
    for (const card of parseCards(md)) {
      if (seen.has(card.id)) continue;
      seen.add(card.id);
      const plan = schedule(card.id, events.get(card.id) ?? []);
      const target =
        card.passage &&
        (aliases.get("highlight:" + card.passage) ?? card.passage);
      const passage = target ? passages.get(target) : undefined;
      result.push({
        ...(passage ?? i),
        id: card.id,
        url: source ? (passage?.url ?? card.url ?? origin?.url) : undefined,
        passage: passage?.passage ?? card.passage,
        notice:
          card.passage && !passage
            ? "Original passage unavailable"
            : (passage ?? i).notice,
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
  const mode = select(page, "Flashcard format", [
    "Question and answer",
    "Fill in the blank (cloze)",
  ]);
  const cardField = (value: string) => {
    const label = el(page, "label");
    const caption = el(label, "span");
    const field = el(label, "textarea");
    field.required = true;
    field.value = value;
    return { caption, field };
  };
  const { caption: questionLabel, field: q } = cardField(question || selection);
  const { caption: answerLabel, field: a } = cardField(answer);
  const hint = el(page, "small");
  el(page, "h3", "Question preview");
  const preview = el(page, "p", "", "pacer-preview");
  const update = () => {
    const fill = mode.selectedIndex === 1;
    questionLabel.textContent = fill ? "Complete sentence" : "Question";
    answerLabel.textContent = fill ? "Exact words to hide" : "Answer";
    hint.textContent = fill
      ? "Every exact match will be hidden. Leave enough context to recall the missing words."
      : "Ask one question you can answer from memory.";
    const front =
      fill && a.value.trim() ? q.value.replaceAll(a.value, "[…]") : q.value;
    preview.textContent =
      front.trim().replace(/\s+/g, " ") ||
      (fill
        ? "Enter a sentence to preview it."
        : "Enter a question to preview it.");
  };
  mode.onchange = q.oninput = a.oninput = update;
  update();
  button(
    page,
    "Save flashcard",
    async () => {
      const content = block(
        crypto.randomUUID(),
        mode.selectedIndex ? cloze(q.value, a.value) : q.value,
        a.value,
        i.url,
        i.passage,
      );
      const source = p.store.file(i.path);
      if (!source)
        throw Error(
          "The source note is unavailable. Check its location and try again.",
        );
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
      new Notice("Flashcard saved.");
      if (!p.focus) p.refresh();
    },
    true,
  );
}
export function recall(p: Pacer, page: HTMLElement, i: Item) {
  const c = i.card!;
  el(
    page,
    "p",
    i.word ? "What does this word mean here?" : c.q,
    "pacer-prompt",
  );
  if (i.word?.hint) el(page, "p", "Source · " + i.word.hint);
  const reveal = button(
    page,
    "Reveal answer",
    async () => {
      const current = await p.check(i);
      if (!current?.card) return;
      reveal.remove();
      el(page, "p", current.card.a, "pacer-panel");
      for (const passage of current.word?.context ?? [])
        el(page, "p", passage, "pacer-preview");
      el(
        page,
        "p",
        "Choose Again if you missed it. If you remembered it, choose Hard, Good or Easy based on the effort it took.",
      );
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
      if (i.word) {
        button(page, "Open word note", () => p.source(current));
        if (current.url) link(page, "Open in BookOrbit", current.url);
        return;
      }
      if (
        current.guide === undefined &&
        current.path &&
        current.notice !== "Original passage unavailable"
      ) {
        button(page, "Preview source", async () => {
          const m = dialog(p.app, i.title);
          const fresh = await p.check(i);
          if (fresh) el(m.contentEl, "p", await p.store.body(fresh));
        });
        button(page, "Open source", () => p.source(current));
      }
      button(
        page,
        i.guide === undefined ? "Open flashcard note" : "Open guide",
        () => p.source({ ...i, path: c.file }),
      );
      if (i.url) link(page, "Open in BookOrbit", i.url);
    },
    true,
  );
}
