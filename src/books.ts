import { kindOf, root, safe, webLink, type Item } from "./core";
export function learningPath(book: string) {
  if (!/^[\w-]+$/.test(book)) throw Error("Invalid BookOrbit book identifier");

  return root + "/Books/" + book + " - Learning.md";
}
export function passages(text: string) {
  const parsed = new Map<string, { text: string; url?: string }>();
  for (const part of text
    .replaceAll("\r", "")
    .split(/^---\s*$/m)
    .slice(1)) {
    const quote = part.match(/^(?:>[^\n]*(?:\n|$))+/m)?.[0];
    if (!quote || quote.startsWith("> [!")) continue;
    const text = quote.replace(/^> ?/gm, "").trim().replace(/\s+/g, " ");
    const url = webLink(
      part.match(/\[Open in reader\]\((.+?)\)(?=\*|\s|$)/)?.[1],
    );
    if (text) parsed.set(JSON.stringify([text, url]), { text, url });
  }

  return [...parsed.values()];
}
export function records(md: string) {
  return md
    .split(/^## Highlight \^/m)
    .slice(1)
    .map((block) => {
      const id = block.split("\n")[0].trim();
      const text = block.match(/^> (.*)$/m)?.[1] ?? "";
      const kind = kindOf([block.match(/^Type: (.*)$/m)?.[1] ?? ""]);
      const url = webLink(block.match(/^Reader: (.*)$/m)?.[1]);

      return { id, text, kind, url };
    });
}
export async function reconcile(book: Item, body: string, md: string) {
  const old = records(md);
  const found = new Set<string>();
  const items: Item[] = [];
  for (const part of passages(body)) {
    const matches = old.filter((r) => r.text === safe(part.text));
    const exact = matches.find((r) => r.url === (part.url ?? book.url));
    const same =
      exact ??
      (matches.length === 1 && matches[0].url === undefined
        ? matches[0]
        : undefined);
    const bytes = new TextEncoder().encode(
      JSON.stringify([book.book, part.text, part.url]),
    );
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const id =
      same?.id ??
      Array.from(new Uint8Array(digest), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join("");
    if (found.has(id)) continue;
    found.add(id);
    items.push({
      ...book,
      title: book.title + " · " + part.text.slice(0, 45),
      text: part.text,
      id: "highlight:" + id,
      passage: id,
      kind: same?.kind,
      url: part.url ?? book.url,
    });
  }

  return { items, missing: old.filter((r) => !found.has(r.id)) };
}
export function connectionCount(md: string) {
  let weight = 0;
  const content = md
    .split(/^# Back Matter/im)[0]
    .replace(/<!--[^]*?-->|!\[\[.*?\]\]|```[^]*?```/g, "");
  for (const line of content.split("\n")) {
    if (
      !/based_on::|used_in::|Zoom:|see::/.test(line) &&
      /\[\[[^\]]+\]\]/.test(line)
    )
      weight++;
  }
  for (const line of md.split("\n")) {
    if (/see::.*\[\[.+\]\]/.test(line) && !line.includes("<!--"))
      weight += line.includes("because") ? 2 : 1;
  }

  return weight;
}

export interface Annotation {
  id?: string | number;
  bookId: string | number;
  text: string;
}

export function annotationMatches(
  book: string,
  passage: string,
  rows: Annotation[],
) {
  return rows.filter(
    (row) =>
      String(row.bookId) === book &&
      row.text?.trim().replace(/\s+/g, " ") === passage,
  );
}
