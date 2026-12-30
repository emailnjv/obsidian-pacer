import { safe, types, type Item, type EventRow, type Kind } from "./core";

export type Legacy = {
  from: string;
  book: string;
  path: string;
  text: string;
  url?: string;
  collection?: string;
  kind?: Kind;
};
export type Decision = {
  v: 1;
  id: string;
  from: string;
  to: string;
  replaces: string[];
};
export type Match = {
  from: string;
  label: string;
  path?: string;
  choices: Item[];
  suggested?: Item;
  conflict: boolean;
  replaces: string[];
};
export function decisionRows(md: string) {
  const records: Decision[] = [];
  for (const line of md.split("\n")) {
    if (!line.startsWith("- ")) continue;
    const row = JSON.parse(line.slice(2));
    if (
      row.v !== 1 ||
      typeof row.id !== "string" ||
      typeof row.from !== "string" ||
      typeof row.to !== "string" ||
      !Array.isArray(row.replaces) ||
      !(
        (row.to.startsWith("orbit:") &&
          (row.from.startsWith("highlight:") || row.from.endsWith(".md"))) ||
        (row.from.startsWith("class:orbit:") && types.includes(row.to)) ||
        (row.to === "dismiss" && row.from.startsWith("suggestion:"))
      )
    )
      throw Error(
        "PACER could not read a saved decision. Compare the file with a backup.",
      );
    records.push(row);
  }
  return records;
}
export function resolve(decisions: Decision[]) {
  const superseded = new Set(
    decisions.flatMap((d) =>
      d.replaces.map((id) => JSON.stringify([d.from, id])),
    ),
  );
  const active = new Map<string, Decision[]>(),
    aliases = new Map<string, string>(),
    dismissed = new Set<string>();
  for (const d of decisions) {
    if (superseded.has(JSON.stringify([d.from, d.id]))) continue;
    const rows = active.get(d.from) ?? [];
    rows.push(d);
    active.set(d.from, rows);
  }
  for (const [key, rows] of active) {
    if (key.startsWith("class:")) continue;
    if (rows.every((r) => r.to === rows[0].to)) {
      if (rows[0].to === "dismiss")
        dismissed.add(key.slice("suggestion:".length));
      else aliases.set(key, rows[0].to);
    }
  }
  return { aliases, active, dismissed };
}
export function remap(events: EventRow[], aliases: Map<string, string>) {
  const unique = new Map<string, EventRow>();
  for (const e of events)
    unique.set(e.id, { ...e, target: aliases.get(e.target) ?? e.target });
  return [...unique.values()].sort(
    (a, b) => a.at - b.at || a.id.localeCompare(b.id),
  );
}
export function migration(
  items: Item[],
  old: Legacy[],
  history: EventRow[],
  decisions: Decision[],
) {
  const { aliases, active, dismissed } = resolve(decisions);
  const reading = new Map(items.filter((i) => i.reading).map((i) => [i.id, i]));
  const originals = new Map<string, Item[]>();
  const groups = new Map<string, Item[]>(),
    quotes = new Map<string, Item>();
  for (const i of reading.values()) {
    if (i.reading?.collection) {
      const key = JSON.stringify([
        i.book,
        i.reading.collection,
        safe(i.reading.original ?? ""),
      ]);
      const matching = originals.get(key) ?? [];
      matching.push(i);
      originals.set(key, matching);
    }
    const g = groups.get(i.book!) ?? [];
    g.push(i);
    groups.set(i.book!, g);
    if (i.reading!.quote !== undefined) quotes.set(i.path, i);
  }
  const existing = new Set(items.map((i) => i.id));
  const pending = new Map<string, Match>();
  const earlier = new Map<string, Legacy[]>();
  const seen = new Set<string>();
  for (const record of old) {
    const { from, book, text, url, path, collection } = record;
    const target = aliases.get(from);
    if (target) {
      const group = earlier.get(target) ?? [];
      group.push(record);
      earlier.set(target, group);
      continue;
    }
    if (existing.has(from)) continue;
    const choices = groups.get(book) ?? [];
    const matches = (
      originals.get(JSON.stringify([book, collection, text])) ?? []
    ).filter((i) => !url || i.url === url);
    const conflict = active.has(from) || seen.has(from);
    seen.add(from);
    const suggested =
      matches.length === 1 && !conflict ? matches[0] : undefined;
    pending.set(from, {
      from,
      label: text,
      path,
      choices,
      suggested,
      conflict,
      replaces: active.get(from)?.map((d) => d.id) ?? [],
    });
  }
  for (const e of history) {
    if (aliases.has(e.target) || pending.has(e.target)) continue;
    const q = quotes.get(e.target);
    if (
      q ||
      ((e.target.startsWith("highlight:") ||
        /^2 - Literature\/Quotes\/.+\.md$/.test(e.target)) &&
        !existing.has(e.target))
    ) {
      pending.set(e.target, {
        from: e.target,
        label: e.target,
        choices: q ? [q] : [],
        suggested: q,
        conflict: false,
        replaces: [],
      });
    }
  }
  for (const [from, rows] of active) {
    if (
      from.startsWith("class:") ||
      aliases.has(from) ||
      rows[0].to === "dismiss"
    )
      continue;
    pending.set(from, {
      from,
      label: pending.get(from)?.label ?? from,
      choices: [...new Set(rows.map((d) => d.to))].flatMap(
        (id) => reading.get(id) ?? [],
      ),
      conflict: true,
      replaces: rows.map((d) => d.id),
    });
  }
  for (const [id, rows] of earlier) {
    const item = reading.get(id);
    if (!item) continue;
    const r = item.reading!;
    r.earlier = rows.map(
      (row) => row.path + "#^" + row.from.slice("highlight:".length),
    );
    r.conflicts = [
      ...new Set([
        ...(r.conflicts ?? []),
        ...rows.flatMap((row) => row.kind ?? []),
      ]),
    ];
    item.kind ??= r.conflicts[0];
  }
  const classifications = new Map<string, Decision[]>();
  for (const [key, rows] of active) {
    if (!key.startsWith("class:")) continue;
    const id = key.slice(6),
      item = reading.get(id);
    classifications.set(id, rows);
    if (!item?.reading) continue;
    const chosen = rows.map((r) => r.to as Kind);
    if (item.kind && chosen.every((k) => k === item.kind))
      item.reading.conflicts = [item.kind];
    else
      item.reading.conflicts = [
        ...new Set([...(item.reading.conflicts ?? []), ...chosen]),
      ];
  }
  return {
    classifications,
    aliases,
    dismissed,
    pending: [...pending.values()],
    history: remap(history, aliases),
  };
}
