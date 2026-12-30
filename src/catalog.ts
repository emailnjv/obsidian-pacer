import {
  byTarget,
  eligible,
  permitted,
  root,
  under,
  type Config,
  type Item,
} from "./core";
import {
  joinReading,
  collection,
  quoteNote,
  split,
  vocabulary,
  type Meaning,
} from "./literature";
import { connectionCount, reconcile, records, learningPath } from "./books";
import {
  decisionRows,
  migration,
  type Decision,
  type Legacy,
} from "./migration";
import {
  candidate,
  discover,
  workNote,
  workSource,
  type Candidate,
  type WorkSource,
} from "./workday";
import { schedule } from "./cards";
import type { Store } from "./store";
import type { TFile } from "obsidian";

export const mappings = root + "/Mappings";
export const companions = root + "/Passages";
export type Version = { version: number; state: Meaning["state"] };
export type WorkFile = { source: WorkSource; rows: Candidate[] };
type Parsed = {
  notes?: Item[];
  passages?: Item[];
  quote?: Item;
  words?: Meaning[];
  movedTerm?: { from: string; to: string };
  work?: WorkFile;
  legacy?: Legacy[];
  decisions?: Decision[];
  companion?: { target: string; item: Item };
  problem?: string;
};
export type Snapshot = Awaited<ReturnType<Catalog["assemble"]>>;
export function tick() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0));
}
export class Catalog {
  private waiting = new Set<string>();
  metadataReady() {
    if (!this.waiting.size) return;
    for (const path of this.waiting) this.cache.delete(path);
    this.waiting.clear();
    this.invalidateHistory();
  }
  private cache = new Map<string, { stamp: string; data: Parsed }>();
  private generation = 0;
  private cancelled = -1;
  cancel() {
    this.cancelled = this.generation;
    this.generation++;
    this.latest = undefined;
  }
  private config = "";
  private latest?: Promise<Snapshot>;
  private versions: Record<string, Version>;
  progress = "";
  constructor(readonly store: Store) {
    this.versions = store.app.loadLocalStorage("pacer-meaning-versions") ?? {};
  }
  invalidateHistory() {
    this.generation++;
    this.latest = undefined;
  }
  invalidate(path?: string) {
    if (path) {
      this.cache.delete(path);
      this.waiting.delete(path);
      if (under(path, root + "/Books"))
        for (const [key, value] of this.cache)
          if (value.data.notes?.[0]?.book) this.cache.delete(key);
    } else {
      this.cache.clear();
      this.waiting.clear();
    }
    this.store.invalidate(path);
    this.latest = undefined;
    this.generation++;
  }
  private async parse(f: TFile, c: Config): Promise<Parsed> {
    const store = this.store,
      path = f.path;
    if (under(path, mappings))
      return { decisions: decisionRows(await store.read(path)) };
    if (under(path, root + "/Books")) {
      const book = f.basename.match(/^([\w-]+) - Learning$/)?.[1];
      if (!book) return {};
      const md = await store.read(path),
        ref = md.match(/^Source: \[\[([^\]|#]+)/m)?.[1];
      const collection = ref
        ? store.app.metadataCache.getFirstLinkpathDest(ref, path)?.path
        : undefined;
      return {
        legacy: records(md).map((r) => ({
          ...r,
          from: "highlight:" + r.id,
          path,
          book,
          collection:
            ref && collection?.replace(/\.md$/, "") === ref.replace(/\.md$/, "")
              ? collection
              : undefined,
        })),
      };
    }
    const item = store.describe(f, c);
    if (under(path, companions)) {
      const { fm } = split(await store.read(path), store.codec);
      return { companion: { target: String(fm.pacer_passage), item } };
    }
    if (under(path, root) || path === "4 - Project/Roobet/Workday settings.md")
      return {};
    const cache = store.app.metadataCache.getFileCache(f);
    if (!cache) {
      this.waiting.add(path);
      return {};
    }
    const meta = cache.frontmatter ?? {};
    if (
      [
        "dashboard",
        "vocabulary-redirect",
        "vocabulary-draft",
        "vocabulary-migration",
        "vocabulary-index",
      ].includes(meta.bo_kind)
    )
      return {};
    if (
      ["collection", "quote", "vocabulary"].includes(meta.bo_kind) ||
      meta.pacer_insight ||
      workSource(path, meta) ||
      meta.workday_version
    ) {
      if (!permitted(path, item.tags, c)) return {};
      const raw = await store.read(path),
        { fm, body } = split(raw, store.codec);
      if (fm.bo_kind !== meta.bo_kind)
        throw Error(
          "Note properties changed during indexing. Rebuild the learning index.",
        );
      if (
        fm.bo_kind === "collection" &&
        (fm.bo_active != null || /<!-- bo-(live|archive)-/.test(body))
      )
        return { passages: collection(item, fm, body) };
      if (fm.bo_kind === "quote")
        return { quote: await quoteNote(item, fm, body, raw) };
      if (fm.bo_kind === "vocabulary")
        return {
          words: await vocabulary(item, fm, body),
          movedTerm:
            typeof fm.bo_original_path === "string" &&
            fm.bo_original_path.endsWith(".md")
              ? { from: fm.bo_original_path, to: path }
              : undefined,
        };
      if (fm.pacer_insight)
        return { notes: [await workNote(item, fm, body, raw)] };
      const source = workSource(path, fm);
      if (source)
        return {
          work: { source, rows: await discover(source, body, c) },
        };
      if (fm.bo_kind !== "collection") return {};
    }
    if (!eligible(path, item.tags, c)) return {};
    if (item.book) {
      const raw = await store.read(path);
      if (/<!-- bo-(live|archive)-/.test(raw))
        throw Error(
          "This highlight collection is missing its Literature properties.",
        );
      const result = await reconcile(
        item,
        raw,
        await store.read(learningPath(item.book)),
      );
      item.unmatched = result.missing.length;
      return { notes: [item, ...result.items] };
    }
    if (item.stage === 2)
      item.connections = connectionCount(await store.read(path));
    return { notes: [item] };
  }
  get(c: Config): Promise<Snapshot> {
    const config = JSON.stringify([
      c.paths,
      c.include,
      c.exclude,
      c.allow,
      c.block,
      c.overrides,
      c.fallback,
      c.discovery,
    ]);
    if (this.config !== config) {
      this.invalidate();
      this.config = config;
    }
    if (!this.latest) {
      const token = this.generation;
      this.latest = this.scan(c, token)
        .then((snapshot): Snapshot | Promise<Snapshot> => {
          if (token <= this.cancelled) throw Error("Indexing cancelled.");
          return token === this.generation && snapshot ? snapshot : this.get(c);
        })
        .catch((e) => {
          if (token === this.generation) this.latest = undefined;
          throw e;
        });
    }
    return this.latest;
  }
  private async scan(c: Config, token: number): Promise<Snapshot | undefined> {
    const files = this.store.vault.getMarkdownFiles();
    const all: Parsed[] = [];
    let count = 0;
    for (const file of files) {
      const path = file.path;
      const stamp = file.stat.mtime + ":" + file.stat.size;
      let cached = this.cache.get(path);
      const cachedBefore = cached?.stamp === stamp;
      if (!cached || cached.stamp !== stamp) {
        let data: Parsed;
        try {
          data = await this.parse(file, c);
        } catch (e) {
          data = {
            problem:
              path +
              " · " +
              (e instanceof Error
                ? e.message
                : "PACER could not read this file."),
          };
        }
        if (token !== this.generation) return;
        cached = { stamp, data };
        this.cache.set(path, cached);
      }
      all.push(cached.data);
      if (++count % 150 === 0 && !cachedBefore) {
        this.progress = count + " of " + files.length;
        await tick();
        if (token !== this.generation) return;
      }
    }
    this.progress = "";
    return this.assemble(all);
  }
  async assemble(all: Parsed[]) {
    const errors = all.flatMap((p) => p.problem ?? []);
    const notes: Item[] = all
      .flatMap((p) => p.notes ?? [])
      .map((i) => ({ ...i, insight: i.insight && { ...i.insight } }));
    const works = all.flatMap((p) => p.work ?? []);
    const suggestions = works.flatMap((w) => w.rows);
    const reading = new Map<
      string,
      { passage?: Item; quote?: Item; duplicate?: boolean }
    >();
    const companion = new Map<string, Item>();
    const meanings = new Map<string, Meaning>();
    const duplicates = new Set<string>();
    for (const data of all) {
      for (const i of [
        ...(data.passages ?? []),
        ...(data.quote ? [data.quote] : []),
      ]) {
        const slot = data.quote ? "quote" : "passage";
        const pair = reading.get(i.id) ?? {};
        if (pair[slot]) {
          errors.push(
            i.path +
              " · More than one note uses this highlight ID. Check for duplicate imports.",
          );
          pair.duplicate = true;
        }
        pair[slot] = i;
        reading.set(i.id, pair);
      }
      if (data.companion)
        companion.set(data.companion.target, data.companion.item);
      for (const w of data.words ?? []) {
        const id = w.item.id,
          previous = meanings.get(id);
        if (previous) {
          duplicates.add(id);
          errors.push(
            w.item.path +
              " · Several entries share this meaning ID. Check the vocabulary import.",
          );
        }
        if (
          !previous ||
          w.state === "removed" ||
          (previous.state !== "removed" && w.version > previous.version)
        )
          meanings.set(id, w);
      }
    }
    for (const [id, pair] of reading) {
      if (pair.duplicate) continue;
      const joined = joinReading(pair.passage, pair.quote);
      const earlier = companion.get(id);
      const i = {
        ...joined,
        reading: { ...joined.reading!, companion: earlier?.path },
      };
      i.kind ??= earlier?.kind;
      i.reading.conflicts = [
        ...new Set([
          ...(i.reading.conflicts ?? []),
          ...(earlier?.kind ? [earlier.kind] : []),
        ]),
      ];
      notes.push(i);
    }
    const history = await this.store.history();
    for (const path of this.store.problems)
      errors.push(
        path +
          " · PACER skipped an unreadable review entry. Compare this log with a backup.",
      );
    const mapping = migration(
      notes,
      all.flatMap((p) => p.legacy ?? []),
      history,
      all.flatMap((p) => p.decisions ?? []),
    );
    // Historical whole-note events stay attached to the note. Never use
    // those events to grade its first meaning or rewrite the source log.
    const paths = new Map<string, string | null>();
    for (const { movedTerm: m } of all)
      if (m) paths.set(m.from, paths.has(m.from) ? null : m.to);
    for (const [from, to] of paths) {
      if (
        !to ||
        mapping.aliases.has(from) ||
        this.store.vault.getAbstractFileByPath(from)
      )
        continue;
      mapping.aliases.set(from, to);
    }
    mapping.history = mapping.history.map((e) =>
      paths.has(e.target) && mapping.aliases.has(e.target)
        ? { ...e, target: mapping.aliases.get(e.target)! }
        : e,
    );
    const events = byTarget(mapping.history);
    const words: Item[] = [],
      missing: Item[] = [];
    let updated = false;
    for (const [id, meaning] of meanings) {
      const { item, state, version } = meaning,
        previous = this.versions[id];
      if (
        previous &&
        ((previous.state === "removed" && state !== "removed") ||
          previous.version > version ||
          (previous.version === version &&
            previous.state === "archived" &&
            state === "ready"))
      ) {
        errors.push(
          item.path +
            " · PACER skipped an outdated meaning. Check the latest Literature sync.",
        );
        continue;
      }
      if (
        !previous ||
        previous.version !== version ||
        previous.state !== state
      ) {
        this.versions[id] = { version, state };
        updated = true;
      }
      if (duplicates.has(id)) continue;
      if (state === "missing") missing.push(item);
      else if (state === "waiting")
        errors.push(
          item.title +
            " · Waiting for Literature to sync the latest definition.",
        );
      else if (state === "ready") {
        const log = events.get(id) ?? [];
        const changed = log.filter((e) => e.grade).at(-1)?.revision;
        words.push({
          ...item,
          notice:
            changed && changed !== item.revision
              ? "The definition has changed since your last review."
              : undefined,
          card: { ...item.card!, ...schedule(id, log) },
        });
      }
    }
    if (updated)
      this.store.app.saveLocalStorage("pacer-meaning-versions", this.versions);
    const approved = new Map<string, Item[]>(),
      sources = new Map<string, WorkFile[]>();
    for (const w of works) {
      const list = sources.get(w.source.id) ?? [];
      list.push(w);
      sources.set(w.source.id, list);
    }
    for (const i of notes) {
      if (!i.insight) continue;
      const r = i.insight;
      const same = approved.get(r.excerpt) ?? [];
      same.push(i);
      approved.set(r.excerpt, same);
      const found = sources.get(r.source) ?? [];
      if (found.length !== 1) {
        i.notice = found.length
          ? "Several Workday notes match this insight."
          : "The Workday note is unavailable.";
        continue;
      }
      const source = found[0];
      r.path = source.source.path;
      if (!source.rows.some((row) => row.excerpt === r.excerpt)) {
        const text = r.original.replace(/&#(\d{1,3});/g, (_, x) =>
          String.fromCharCode(Number(x)),
        );
        if (
          !(await this.store.read(source.source.path)).includes(text) ||
          (await candidate(source.source, r.section, text)).excerpt !==
            r.excerpt
        )
          i.notice =
            "The Workday excerpt has changed. Your saved excerpt is unchanged.";
      }
    }
    const inbox = [
      ...new Map(
        suggestions
          .filter(
            (r) =>
              !approved.has(r.excerpt) && !mapping.dismissed.has(r.excerpt),
          )
          .map((r) => [r.excerpt, r]),
      ).values(),
    ];
    const byId = new Map<string, Item>();
    for (const i of notes) {
      if (byId.has(i.id)) {
        errors.push(
          i.path + " · Several items share a review ID. PACER skipped them.",
        );
        duplicates.add(i.id);
      }
      byId.set(i.id, i);
    }
    for (const id of duplicates) byId.delete(id);
    for (const i of byId.values())
      if ((i.reading?.conflicts?.length ?? 0) > 1)
        i.notice = [i.notice, "Conflicting PACER types"]
          .filter(Boolean)
          .join(" · ");
    return {
      ...mapping,
      events,
      errors,
      notes: [...byId.values()],
      byId,
      words,
      missing,
      works,
      approved,
      inbox,
    };
  }
}
