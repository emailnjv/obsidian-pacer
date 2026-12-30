import { createEmptyCard, fsrs } from "ts-fsrs";
import { webLink, type EventRow } from "./core";

const scheduler = fsrs({ enable_fuzz: false });
export const ratings = ["Again", "Hard", "Good", "Easy"];
export function gradedRounds(id: string, h: EventRow[]) {
  const rounds = new Map<string, EventRow>();
  for (const e of h) {
    if (e.target !== id || !e.grade || !e.round) continue;
    const prev = rounds.get(e.round);
    if (
      !prev ||
      e.grade < prev.grade! ||
      (e.grade === prev.grade && e.at < prev.at)
    )
      rounds.set(e.round, e);
  }
  const sequence = [...rounds.values()].sort(
    (a, b) => a.at - b.at || a.id.localeCompare(b.id),
  );
  return sequence;
}
export function schedule(id: string, h: EventRow[]) {
  const sequence = gradedRounds(id, h);
  let card = createEmptyCard(new Date(0));
  for (const e of sequence)
    card = scheduler.next(card, new Date(e.at), e.grade!).card;

  return {
    round: String(sequence.length),
    due: card.due.getTime(),
    last: sequence.at(-1)?.grade,
  };
}
export function cloze(text: string, word: string) {
  if (!word.trim() || !text.includes(word))
    throw Error(
      "Copy the exact words to hide from the sentence, including capitalization.",
    );

  return text.replaceAll(word, "[…]");
}
export function block(
  id: string,
  q: string,
  a: string,
  url?: string,
  passage?: string,
) {
  if (!q.trim() || !a.trim()) throw Error("Enter a question and an answer.");
  const line = (x: string) => x.trim().replace(/\s+/g, " ");

  return [
    "",
    "## Card ^" + id,
    "",
    "**Q** " + line(q),
    "",
    "**A** " + line(a),
    passage ? "Passage: " + passage : "",
    url ? "Reader: " + url : "",
    "",
  ].join("\n");
}
export function parseCards(md: string) {
  return md
    .split(/^## Card \^/m)
    .slice(1)
    .flatMap((chunk) => {
      const id = chunk.split(/\r?\n/)[0].trim();
      const q = chunk.match(/^\*\*Q\*\* (.+)$/m)?.[1];
      const a = chunk.match(/^\*\*A\*\* (.+)$/m)?.[1];
      const url = webLink(chunk.match(/^Reader: (.+)$/m)?.[1]);
      const passage = chunk.match(/^Passage: (.+)$/m)?.[1];

      return id && q && a ? [{ id, q, a, url, passage }] : [];
    });
}
