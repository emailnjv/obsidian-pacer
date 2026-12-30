import { scheduledMeaning } from "./vocabulary";
import {
  byTarget,
  due,
  score,
  type Config,
  type Item,
  type EventRow,
} from "./core";
export const modes = [
  "Recall",
  "Rediscover",
  "Practice",
  "Connect",
  "Develop",
  "Classify",
  "Vocabulary",
];
// Sessions store mode names, so display labels can change independently.
export function activityLabel(mode: string) {
  switch (mode) {
    case "Recall":
      return "Flashcards";
    case "Practice":
      return "Practice by type";
    case "Develop":
      return "Develop ideas";
    default:
      return mode;
  }
}
const cost = [25, 60, 120, 90, 150, 25, 25];
export const batchSize = 40;
function source(i: Item) {
  if (i.reading) return i.reading.medium ?? "book";
  if (i.insight) return "work";
  if (i.word) return "vocabulary";
  return i.book ? "book" : "note";
}
function spread(items: Item[], key: (i: Item) => string) {
  const groups = new Map<string, Item[]>();
  for (const i of items) {
    const k = key(i),
      group = groups.get(k) ?? [];
    group.push(i);
    groups.set(k, group);
  }
  const queue = [...groups.values()].map((group) => ({ group, index: 0 }));
  const result: Item[] = [];
  for (let n = 0; n < queue.length; n++) {
    const entry = queue[n];
    result.push(entry.group[entry.index++]);
    if (entry.index < entry.group.length) queue.push(entry);
  }
  return result;
}
function rotate(items: Item[]) {
  return spread(
    spread(items, (i) => i.reading?.collection ?? i.insight?.source ?? i.path),
    source,
  );
}

export function plan(
  notes: Item[],
  deck: Item[],
  history: EventRow[],
  c: Config,
  now: number,
  words: Item[] = [],
  events = byTarget(history),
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
  const log = (i: Item) => events.get(i.id) ?? [];
  const ready = notes.filter((i) => due(i, log(i), c, now, weight(i)));
  const rank = new Map(
    ready.map((i) => [i.id, score(i, log(i), c, now) * weight(i)]),
  );
  ready.sort(
    (a, b) =>
      rank.get(b.id)! - rank.get(a.id)! ||
      (b.modified ?? 0) - (a.modified ?? 0),
  );
  const practice = (items: Item[]) =>
    items
      .filter((i) => i.card!.due <= now)
      .sort((a, b) => a.card!.due - b.card!.due);
  const groups = [
    practice(deck),
    ready,
    ready.filter((i) => i.kind),
    ready
      .filter((i) => i.guide === undefined && (i.stage === 2 || i.stage === 4))
      .sort((a, b) => (a.connections ?? 0) - (b.connections ?? 0)),
    ready.filter((i) => i.stage === 0 || i.stage === 1),
    ready.filter((i) => !i.kind),
    practice(words.filter((i) => scheduledMeaning(i, c))),
  ];
  const scheduled = (i: Item) => (i.card ? i.card.due > 0 : events.has(i.id));
  const backlog = new Set<string>();
  const tracks = groups.map((g, n) => {
    const dueItems: Item[] = [],
      fresh: Item[] = [];
    for (const i of g) {
      if (scheduled(i)) {
        dueItems.push(i);
        if (c.weights[n]) backlog.add(i.id);
      } else fresh.push(i);
    }
    return [rotate(dueItems), rotate(fresh)].map((items) => ({
      items,
      index: 0,
    }));
  });
  const pools = tracks.map(([a, b]) => a.items.concat(b.items));
  const queue: Item[] = [],
    seen = new Set<string>(),
    spent = modes.map(() => 0);
  const target = c.minutes * 60;
  const dueShare = 0.5 + 0.35 * Math.min(1, backlog.size / (target / 25));
  let used = 0,
    dueTime = 0;
  while (used < target) {
    const options = tracks.flatMap((pair, n) => {
      if (!c.weights[n] || used + cost[n] > target) return [];
      return pair.flatMap((track, lane) => {
        while (
          track.index < track.items.length &&
          seen.has(track.items[track.index].id)
        )
          track.index++;
        if (track.index === track.items.length) return [];
        return [{ n, lane, item: track.items[track.index] }];
      });
    });
    if (!options.length) break;
    const prefer = used === 0 || dueTime < used * dueShare ? 0 : 1;
    options.sort(
      (a, b) =>
        Number(a.lane !== prefer) - Number(b.lane !== prefer) ||
        spent[a.n] / c.weights[a.n] - spent[b.n] / c.weights[b.n] ||
        c.weights[b.n] - c.weights[a.n],
    );
    const { n, lane, item } = options[0];
    queue.push({ ...item, mode: modes[n] });
    spent[n] += cost[n];
    used += cost[n];
    if (lane === 0) dueTime += cost[n];
    seen.add(item.id);
  }
  return { queue, pools };
}
