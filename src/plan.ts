import { due, score, type Config, type Item, type EventRow } from "./core";
export const modes = [
  "Recall",
  "Rediscover",
  "Practice",
  "Connect",
  "Develop",
  "Classify",
];
const cost = [25, 60, 120, 90, 150, 25];
export function plan(
  notes: Item[],
  deck: Item[],
  history: EventRow[],
  c: Config,
  now: number,
) {
  const boost = new Map<string, number>();
  for (const card of deck) {
    const last = card.card?.last;
    if (last)
      boost.set(
        card.passage ?? card.path,
        Math.max(
          boost.get(card.passage ?? card.path) ?? 0,
          last <= 2 ? 2 : last === 4 ? 0.65 : 1,
        ),
      );
  }
  const weight = (i: Item) =>
    (boost.get(i.passage ?? i.path) ?? 1) * (i.stage === 3 ? 1.15 : 1);
  const ready = notes.filter((i) => due(i, history, c, now, weight(i)));
  const rank = new Map(
    ready.map((i) => [i.id, score(i, history, c, now) * weight(i)]),
  );
  ready.sort((a, b) => rank.get(b.id)! - rank.get(a.id)!);
  const groups = [
    deck.filter((i) => i.card!.due <= now),
    ready,
    ready.filter((i) => i.kind),
    ready
      .filter((i) => i.guide === undefined && (i.stage === 2 || i.stage === 4))
      .sort((a, b) => (a.connections ?? 0) - (b.connections ?? 0)),
    ready.filter((i) => i.stage === 0 || i.stage === 1),
    ready.filter((i) => !i.kind),
  ];
  const pools = groups.map((g, n) => g.map((i) => ({ ...i, mode: modes[n] })));
  const queue: Item[] = [];
  const spent = modes.map(() => 0);
  const seen = new Set<string>();
  let left = c.minutes * 60;

  while (left > 0) {
    const options = modes
      .map((_, n) => n)
      .filter(
        (n) =>
          c.weights[n] > 0 &&
          pools[n].some((i) => !seen.has(i.id)) &&
          (cost[n] <= left || !queue.length),
      );
    if (!options.length) break;
    options.sort(
      (a, b) =>
        spent[a] / c.weights[a] - spent[b] / c.weights[b] ||
        c.weights[b] - c.weights[a],
    );
    const n = options[0];
    const next = pools[n].find((i) => !seen.has(i.id))!;
    queue.push(next);
    spent[n] += cost[n];
    left -= cost[n];
    seen.add(next.id);
  }

  return { queue, pools };
}
