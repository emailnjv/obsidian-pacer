import { list, safe, type Config, type Item, type Kind } from "./core";
import { signature } from "./guides";
import {
  heading,
  kinds,
  setKind,
  split,
  type Codec,
  type Fields,
} from "./literature";

export type WorkSource = {
  type: keyof Config["discovery"];
  id: string;
  path: string;
};
export type Candidate = {
  source: WorkSource;
  section: string;
  anchor: string;
  excerpt: string;
  text: string;
};
export const workFolder = "2 - Literature/Work Insights";
export function workSource(path: string, fm: Fields): WorkSource | undefined {
  const tags = [fm.tags ?? []].flat();
  const row = (type: WorkSource["type"], key: unknown) => ({
    type,
    id: type + ":" + String(key),
    path,
  });
  if (
    fm.meeting_id &&
    (fm.workday_version === 1 || tags.includes("type/meeting"))
  )
    return row("meeting", fm.meeting_id);
  if (
    fm.daily_date &&
    (fm.workday_version === 1 || tags.includes("type/note/daily"))
  )
    return row("daily", fm.daily_date);
  if (
    fm.ticket_id &&
    (tags.includes("jira") || path.startsWith("4 - Project/Roobet/Tasks/"))
  )
    return row("ticket", fm.ticket_id);
  if (fm.closed_sprint && tags.includes("type/sprint-review"))
    return row("sprint", JSON.stringify([fm.closed_sprint, fm.closed_on]));
}
function normalize(s: string) {
  return s
    .replace(/^\s*(?:[-+*]|\d+[.)])\s+/, "")
    .replace(/\s*\^[\w-]+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .normalize("NFC");
}
export async function candidate(
  source: WorkSource,
  section: string,
  value: string,
  block = "",
): Promise<Candidate> {
  const anchor = block || value.match(/\s\^([\w-]+)\s*$/)?.[1] || "";
  const text = normalize(value);
  if (!text) throw Error("Select a passage first.");
  const excerpt = await signature(JSON.stringify([source.id, text]));
  return { source, section, anchor, text, excerpt };
}
const label = (s: string) => s.trim().replace(/:$/, "").toLowerCase();
export async function discover(source: WorkSource, body: string, c: Config) {
  const rows: Candidate[] = [];
  const names = new Set(list(c.discovery[source.type]).map(label));
  let section = "",
    region = "",
    fence = "",
    paragraph = "",
    active = false,
    comment = false;
  const flush = async () => {
    if (normalize(paragraph))
      rows.push(await candidate(source, section, paragraph));
    paragraph = "";
  };
  for (const line of body.replaceAll("\r", "").split("\n")) {
    const t = line.trim();
    if (fence) {
      if (
        t.startsWith(fence) &&
        !t.slice(fence.length).replaceAll(fence[0], "").trim()
      )
        fence = "";
      continue;
    }
    if (region) {
      if (t === "<!-- /" + region + " -->") {
        region = "";
        continue;
      }
      if (
        region === "workday:review" &&
        source.type === "meeting" &&
        active &&
        label(section) === "doodlenote"
      ) {
        const m = t.match(
          /^- \*\*Decision\*\* · (.+?) <!-- wd-([a-f\d]+) -->$/,
        );
        if (m) rows.push(await candidate(source, section, m[1]));
      }
      continue;
    }
    if (comment) {
      if (t.includes("-->")) comment = false;
      continue;
    }
    const marker = t.match(
      /^<!-- (workday:[\w-]+|workday-reading|orbit:[\w-]+)(?: .*?)? -->$/,
    );
    if (marker || t.startsWith("<!--")) {
      await flush();
      if (marker) region = marker[1];
      else comment = !t.includes("-->");
      continue;
    }
    const code = t.match(/^(\x60{3,}|~{3,})/);
    if (code) {
      await flush();
      fence = code[1];
      continue;
    }
    const title = line.match(/^#{1,6}\s+(.+?)\s*$/);
    if (title) {
      await flush();
      section = title[1];
      if (label(section) === "back matter") break;
      active =
        names.has(label(section)) &&
        !/^(?:invitation|agenda|reading|action items|summary|transcript|previous sessions|task review)$/.test(
          label(section),
        );
      continue;
    }
    if (!active || label(section) === "doodlenote") continue;
    if (
      !t ||
      /^(?:>|---|\||(?:[-+*]|\d+[.)])\s+\[[^\]]?\]\s|(?:list|table|task|calendar)\s+from\b)/i.test(
        t,
      ) ||
      /!\[|\x60[=$]|<!--|<%|\{\{/.test(t) ||
      /^(?: {4}|\t)/.test(line)
    ) {
      await flush();
      continue;
    }
    if (/^(?:[-+*]|\d+[.)])\s+/.test(t)) await flush();
    paragraph += (paragraph ? " " : "") + t;
  }
  await flush();
  return rows;
}
export async function selection(
  source: WorkSource,
  body: string,
  selected: string,
  rows: Candidate[],
) {
  const text = selected.trim(),
    at = body.indexOf(text);
  if (!text || at < 0)
    throw Error("Select text in a saved Workday note. Save any edits first.");
  const row = rows.find(
    (r) =>
      r.text === normalize(text) || text.includes("**Decision** · " + r.text),
  );
  if (row) return row;
  if (body.indexOf(text, at + 1) !== -1)
    throw Error("This text appears more than once. Select a longer passage.");
  const section =
    [...body.slice(0, at).matchAll(/^#{1,6}\s+(.+)$/gm)].at(-1)?.[1].trim() ??
    "";
  const anchor = body
    .slice(at + text.length)
    .split("\n")[0]
    .match(/\s\^([\w-]+)\s*$/)?.[1];
  return candidate(source, section, text, anchor);
}
function literal(text: string) {
  return safe(text).replace(
    /[\x60{}[\]<>#!*|^]/g,
    (ch) => "&#" + ch.charCodeAt(0) + ";",
  );
}
export function destination(path: string, section: string, anchor: string) {
  const fragment = anchor ? "^" + anchor : section;
  return (
    path.replace(/\.md$/, "") +
    (fragment && !/[#|\][\n]/.test(fragment) ? "#" + fragment : "")
  );
}
export function workMarkdown(
  codec: Codec,
  row: Candidate,
  id: string,
  title: string,
  kind?: Kind,
  old?: string,
) {
  const data = old ? split(old, codec) : undefined;
  const fm = {
    ...data?.fm,
    pacer_insight: id,
    pacer_source: row.source.id,
    pacer_excerpt: row.excerpt,
    pacer_anchor: row.anchor,
    pacer_section: row.section,
    source: "[[" + destination(row.source.path, row.section, row.anchor) + "]]",
  };
  const content = "> " + literal(row.text);
  let body =
    "# " +
    literal(title) +
    "\n\n## Approved excerpt\n\n" +
    content +
    "\n\n## Interpretation\n\n## Connections\n";
  if (data) {
    const section = heading(data.body, "Approved excerpt");
    if (!section || data.fm.pacer_insight !== id)
      throw Error(
        "Check the work insight ID and its Approved excerpt heading before updating.",
      );
    body =
      data.body.slice(0, section.at - section.text.length) +
      content +
      data.body.slice(section.at);
  }
  return (
    "---\n" +
    codec.print(kind ? setKind(fm, kind) : fm).trimEnd() +
    "\n---\n" +
    body
  );
}
export async function workNote(
  base: Item,
  fm: Fields,
  body: string,
  raw: string,
): Promise<Item> {
  if (!fm.pacer_insight || !fm.pacer_source || !fm.pacer_excerpt)
    throw Error(
      "The work insight is missing its ID, source or excerpt reference.",
    );
  const original =
    heading(body, "Approved excerpt")?.text.replace(/^> /, "") ?? "";
  return {
    ...base,
    id: "work:" + fm.pacer_insight,
    stage: 1,
    kind: kinds(fm)[0] ?? base.kind,
    revision: await signature(raw),
    text: heading(body, "Interpretation")?.text || original,
    insight: {
      source: String(fm.pacer_source),
      excerpt: String(fm.pacer_excerpt),
      anchor: String(fm.pacer_anchor ?? ""),
      section: String(fm.pacer_section ?? ""),
      original,
    },
  };
}
