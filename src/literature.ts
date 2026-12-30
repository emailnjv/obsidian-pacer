import { clean, safe, types, webLink, type Item, type Kind } from "./core";
import { signature } from "./guides";

export type Fields = Record<string, unknown>;
export type Codec = {
  parse: (s: string) => Fields;
  print: (fm: Fields) => string;
};
export function split(md: string, codec: Codec) {
  const match = md.match(
    /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/,
  );
  return {
    fm: match ? (codec.parse(match[1]) ?? {}) : {},
    body: md.slice(match?.[0].length ?? 0),
    header: match?.[0] ?? "",
  };
}
export function heading(body: string, name: string) {
  let fence = "";
  const headings = [
    ...body.matchAll(
      /^(?:#{1,6}[ \t]+(.+?)[ \t]*|[ \t]*(\x60{3,}|~{3,}).*)\r?$/gm,
    ),
  ].filter((m) => {
    if (m[2]) {
      if (!fence) fence = m[2];
      else if (m[2].startsWith(fence)) fence = "";
      return false;
    }
    return !fence;
  });
  if (fence) return;
  const matches = headings.filter((m) => m[1].trim() === name);
  if (matches.length !== 1) return;
  const m = matches[0];
  const start = m.index! + m[0].trimEnd().length;
  const end = headings[headings.indexOf(m) + 1]?.index ?? body.length;
  const content = body.slice(start, end).split(/^---[ \t]*\r?$/m)[0];
  return { text: content.trim(), at: start + content.trimEnd().length };
}
function decode(s: string) {
  return s.replace(/&(?:lt|gt|#\d{1,6});/g, (x) =>
    x === "&lt;"
      ? "<"
      : x === "&gt;"
        ? ">"
        : String.fromCodePoint(Number(x.slice(2, -1))),
  );
}
function accountOf(fm: Fields) {
  if (typeof fm.bo_account !== "string" || !fm.bo_account.trim())
    throw Error("The Literature account is missing from the note properties.");
  return fm.bo_account;
}
function positive(value: unknown) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1)
    throw Error("Check the source and highlight IDs in the Literature note.");
  return value;
}
function identity(fm: Fields, n: number) {
  const account = accountOf(fm),
    source = String(positive(fm.bo_id)),
    annotation = positive(n);
  const id = ["orbit", encodeURIComponent(account), source, annotation].join(
    ":",
  );
  return {
    id,
    passage: id,
    book: source,
    stage: 1,
    reading: { account, source, annotation },
  };
}
export function collection(base: Item, fm: Fields, md: string) {
  const source = String(positive(fm.bo_id));
  const medium = fm.bo_source === "article:" + source ? "article" : "book";
  if (
    fm.bo_key !== "collection:" + source ||
    fm.bo_source !== medium + ":" + source ||
    !Array.isArray(fm.bo_active)
  )
    throw Error("The collection properties do not match its BookOrbit source.");
  const live = new Set(fm.bo_active.map(positive)),
    seen = new Set<number>(),
    items: Item[] = [];
  const text = md.replaceAll("\r\n", "\n");
  for (const m of text.matchAll(
    /^<!-- bo-(live|archive)-(\d+) -->\n([\s\S]*?)\n<!-- bo-end -->$/gm,
  )) {
    const n = Number(m[2]),
      block = m[3],
      key = identity(fm, n);
    if (
      seen.has(n) ||
      block.split("\n").filter((l) => l === "^bo-" + n).length !== 1 ||
      live.has(n) !== (m[1] === "live")
    )
      throw Error(
        "A highlight ID is duplicated or does not match the active highlights.",
      );
    seen.add(n);
    if (!live.has(n)) continue;
    const quote = block.split("\n\n^bo-" + n)[0];
    if (!quote.startsWith("> ") || quote === block)
      throw Error("A highlight is missing its quote or block ID.");
    const original = decode(quote.replace(/^> ?/gm, "").trim());
    if (!original) throw Error("A highlight has no text.");
    const url =
      webLink(block.match(/\[Open in reader\]\(([^)\n]+)\)/)?.[1]) ?? base.url;
    items.push({
      ...base,
      ...key,
      reading: { ...key.reading, original, medium, collection: base.path },
      title: String(fm.title || base.title) + " · " + original.slice(0, 50),
      text: original,
      kind: undefined,
      url,
    });
  }
  if (
    items.length !== fm.bo_active.length ||
    seen.size !== (text.match(/<!-- bo-(?:live|archive)-/g) ?? []).length ||
    seen.size !== (text.match(/<!-- bo-end -->/g) ?? []).length
  )
    throw Error(
      "Highlight markers are missing or inconsistent. Check the Literature import.",
    );
  return items;
}
export function kinds(fm: Fields) {
  const tags = [fm.tags ?? []]
    .flat()
    .map((t) => String(t).replace(/^#/, "").toLowerCase());
  return types.filter(
    (k) =>
      fm.information_type === k || tags.includes("pacer/" + k.toLowerCase()),
  );
}
export async function quoteNote(
  base: Item,
  fm: Fields,
  body: string,
  raw: string,
): Promise<Item> {
  const key = identity(fm, positive(fm.bo_annotation));
  if (
    fm.bo_key !== "quote:" + key.reading.annotation ||
    (fm.bookorbit_annotation_id != null &&
      fm.bookorbit_annotation_id !== key.reading.annotation)
  )
    throw Error("The quote note points to different highlight IDs.");
  const quote = decode(
    body
      .match(/^> \[!QUOTE\][^\n]*\r?\n((?:>[^\n]*\n?)+)/im)?.[1]
      .replace(/^> ?/gm, "")
      .trim() ?? "",
  );
  const classes = kinds(fm);
  return {
    ...base,
    ...key,
    kind: classes[0],
    reading: { ...key.reading, quote, conflicts: classes },
    revision: await signature(raw),
    text: heading(body, "Interpretation")?.text || quote || clean(body),
  };
}
export function joinReading(
  passage: Item | undefined,
  quote: Item | undefined,
): Item {
  if (!quote) return passage!;
  const reading = { ...passage?.reading, ...quote.reading! };
  const notice = !passage
    ? "The original highlight is archived or unavailable."
    : reading.quote && reading.quote !== reading.original
      ? "The saved quote differs from the current highlight."
      : undefined;
  return { ...quote, reading, url: passage?.url, notice };
}
export function setKind(fm: Fields, kind: Kind) {
  const tags = [fm.tags ?? []]
    .flat()
    .filter(
      (t) =>
        !types.some(
          (k) =>
            String(t).replace(/^#/, "").toLowerCase() ===
            "pacer/" + k.toLowerCase(),
        ),
    );
  return { ...fm, information_type: kind, tags: [...tags, "PACER/" + kind] };
}
export function appendSection(body: string, name: string, value: string) {
  const dest = heading(body, name);
  if (!dest)
    throw Error(
      "Check for a single " +
        name +
        " heading and close any open code blocks. Your draft is unchanged.",
    );
  const text = safe(value.trim().replaceAll("\r\n", "\n")).replace(
    /^#{1,6}\s/gm,
    "\\$&",
  );
  if (
    !text ||
    ("\n" + dest.text.replaceAll("\r\n", "\n") + "\n").includes(
      "\n" + text + "\n",
    )
  )
    return body;
  const nl = body.includes("\r\n") ? "\r\n" : "\n";
  return (
    body.slice(0, dest.at) +
    nl +
    nl +
    text.replace(/\r?\n/g, nl) +
    body.slice(dest.at)
  );
}
export type Edit =
  { kind: Kind } | { section: "Interpretation" | "Connections"; text: string };
export function editNote(i: Item, raw: string, codec: Codec, edit: Edit) {
  const { fm, body, header } = split(raw, codec);
  if (i.reading) {
    if (
      fm.bo_kind !== "quote" ||
      identity(fm, positive(fm.bo_annotation)).id !== i.id ||
      fm.bo_key !== "quote:" + i.reading.annotation
    )
      throw Error(
        "The quote now points to a different highlight. Reopen it before saving.",
      );
  } else if (!i.insight || "work:" + fm.pacer_insight !== i.id)
    throw Error("The work insight ID changed. Reopen the note before saving.");
  if ("kind" in edit)
    return (
      "---\n" + codec.print(setKind(fm, edit.kind)).trimEnd() + "\n---\n" + body
    );
  return header + appendSection(body, edit.section, edit.text);
}
function regions(body: string) {
  const found = new Map<string, string>();
  for (const m of body.matchAll(
    /<!-- orbit:((?:definition|passage)-[\w-]+) -->([\s\S]*?)<!-- \/orbit:\1 -->/g,
  )) {
    if (found.has(m[1]))
      throw Error(
        "This vocabulary note has duplicate sections. Check the Literature import.",
      );
    found.set(m[1], decode(m[2].trim()));
  }
  return found;
}
export interface Meaning {
  item: Item;
  version: number;
  state: "ready" | "missing" | "waiting" | "archived" | "removed";
}
export async function vocabulary(base: Item, fm: Fields, body: string) {
  const account = accountOf(fm);
  if (!Array.isArray(fm.bo_entries) || !fm.bo_entries.length)
    throw Error("This word note has no saved meanings.");
  const parts = regions(body),
    out: Meaning[] = [];
  for (const entry of fm.bo_entries) {
    const e = JSON.parse(entry);
    if (
      typeof e.id !== "string" ||
      !/^[-\w]+$/.test(e.id) ||
      !Number.isSafeInteger(e.revision) ||
      !Number.isSafeInteger(e.statusRevision ?? e.revision) ||
      !["active", "removed", "archived"].includes(e.status) ||
      !Array.isArray(e.sources) ||
      typeof e.word !== "string" ||
      typeof e.defined !== "boolean"
    )
      throw Error(
        "PACER could not read a meaning. Check the Literature import.",
      );
    const id = "word:" + encodeURIComponent(account) + ":" + e.id;
    const a = parts.get("definition-" + e.id) ?? "";
    const state =
      e.status !== "active"
        ? e.status
        : e.statusRevision > e.revision
          ? "waiting"
          : !e.defined
            ? "missing"
            : "ready";
    if (state === "ready" && (!a || a.startsWith("_No definition yet._")))
      throw Error(
        "The word note is missing a saved definition. Check the Literature import.",
      );
    const language = e.language || "Unknown language";
    const context: string[] = [];
    let hint = "";
    if (state === "ready")
      for (const s of e.sources) {
        if (s.cleared || !s.present || s.changed) continue;
        if (!hint && typeof s.title === "string") hint = s.title;
        const excerpt = parts.get("passage-" + s.id);
        if (s.hasContext && excerpt) context.push(excerpt.replace(/^> /, ""));
      }
    const domains = Array.isArray(e.domains)
      ? e.domains.filter((x: unknown): x is string => typeof x === "string")
      : [];
    const classification = ["general", "domain", "technical"].includes(
      e.classification,
    )
      ? e.classification
      : "general";
    const label =
      (typeof e.label === "string" && e.label.trim()) ||
      (classification === "domain" ? domains.join(" · ") : "");
    for (const encounter of Array.isArray(e.encounters) ? e.encounters : []) {
      if (typeof encounter?.excerpt === "string" && encounter.excerpt.trim())
        context.push(encounter.excerpt);
    }
    const q =
      e.word +
      " · " +
      language +
      (label
        ? " · " + label
        : fm.bo_entries.length > 1
          ? " · Meaning " + (out.length + 1)
          : "");
    const url = webLink(
      account.split("#")[0] + "/vocabulary?entry=" + encodeURIComponent(e.id),
    );
    const item: Item = {
      ...base,
      id,
      title: q,
      stage: 1,
      kind: undefined,
      word: {
        term: e.word,
        classification,
        domains,
        migrated: e.migrated === true,
        language,
        context,
        hint,
      },
      text: context.join("\n\n"),
      url,
      revision: await signature(a),
    };
    if (state === "ready")
      item.card = { q, a, file: base.path, round: "0", due: 0 };
    out.push({
      item,
      state,
      version: Math.max(e.revision, e.statusRevision ?? 0),
    });
  }
  return out;
}
