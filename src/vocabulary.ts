import type { Config, Item, EventRow } from "./core";
import { gradedRounds } from "./cards";

// Consume the migration default once per ready meaning. A later reset
// should follow the current classification rule, even after a re-import.
export function enrollMigrated(items: Item[], config: Config) {
  let changed = false;
  for (const { id, word, card } of items) {
    if (!word?.migrated || !card || config.vocabularyMigrations[id]) continue;
    config.vocabularyOverrides[id] ??= true;
    config.vocabularyMigrations[id] = true;
    changed = true;
  }
  return changed;
}

export function scheduledMeaning(item: Item, config: Config) {
  const override = config.vocabularyOverrides?.[item.id];
  if (typeof override === "boolean") return override;
  return (
    (item.word?.migrated === true && !config.vocabularyMigrations?.[item.id]) ||
    config.vocabularyDefaults?.[item.word?.classification ?? "general"] !==
      false
  );
}
export function matchesMeaning(item: Item, query: string, domain: string) {
  return (
    (!domain || item.word?.domains?.includes(domain)) &&
    [item.title, item.word?.term, ...(item.word?.domains ?? [])].some((x) =>
      x?.toLowerCase().includes(query.trim().toLowerCase()),
    )
  );
}
export function vocabularyDays(
  history: EventRow[],
  account: string,
  timezone: string,
) {
  const prefix = "word:" + encodeURIComponent(account) + ":";
  const targets = new Map<string, EventRow[]>(),
    seen = new Set<string>();
  for (const e of history) {
    if (!e.target.startsWith(prefix) || !e.grade || !e.round || seen.has(e.id))
      continue;
    seen.add(e.id);
    const events = targets.get(e.target) ?? [];
    events.push(e);
    targets.set(e.target, events);
  }
  const dates = new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const days = new Map<string, { practised: number; attempts: number }>();
  for (const [target, events] of targets) {
    const counted = new Set<string>();
    for (const event of gradedRounds(target, events)) {
      const day = dates.format(event.at);
      const row = days.get(day) ?? { practised: 0, attempts: 0 };
      row.attempts++;
      if (!counted.has(day)) row.practised++;
      counted.add(day);
      days.set(day, row);
    }
  }
  return days;
}
