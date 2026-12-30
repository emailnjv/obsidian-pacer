import { Notice, parseYaml, stringifyYaml, requestUrl } from "obsidian";
import {
  annotationMatches,
  passages,
  type Annotation,
  learningPath,
  reconcile,
  records,
} from "./books";
import { types, safe, type Item, type Kind } from "./core";
import { button, dialog, el, input, select } from "./ui";
import type Pacer from "./main";
import { saveLearning } from "./writing";

const wiki = (path: string) => "[[" + path.replace(/\.md$/, "") + "]]";
export async function rememberPassage(
  p: Pacer,
  i: Item,
  kind?: Kind,
  reflection = "",
  relink = false,
  connection = false,
) {
  if (i.reading || i.insight)
    return saveLearning(p, i, kind, reflection, connection);
  if (!i.passage || !i.book) return;
  const path = learningPath(i.book);
  const f = p.store.file(path);
  const header = "## Highlight ^" + i.passage;
  const content = safe("> " + i.text + "\nReader: " + (i.url ?? "") + "\n");
  const update = (md: string) => {
    const entry = md.split("\n").includes(header);
    const note = reflection
      ? "\n" +
        safe(reflection.replace(/^## Highlight/gm, "### Highlight")) +
        "\n"
      : "";
    if (!entry)
      return (
        md +
        "\n" +
        header +
        "\n" +
        content +
        "Type: " +
        (kind ? "PACER/" + kind : "") +
        "\n" +
        note
      );
    const start = md.indexOf(header);
    const end = md.indexOf("\n## Highlight ^", start);
    const chunk = md.slice(start, end === -1 ? undefined : end);
    let next = chunk;
    if (kind) next = next.replace(/^Type:.*$/m, "Type: PACER/" + kind);
    if (relink) next = next.replace(/^> .*\nReader: .*\n/m, () => content);

    return md.replace(chunk, () => next + note);
  };
  if (!f) await p.store.write(path, update("Source: " + wiki(i.path) + "\n"));
  else if (
    kind ||
    reflection ||
    relink ||
    !records(await p.store.read(path)).some((r) => r.id === i.passage)
  )
    await p.app.vault.process(f, update);
}
export async function resolveBook(p: Pacer, i: Item) {
  if (!i.book) return;
  const path = learningPath(i.book);
  const md = await p.store.read(path);
  const { missing, items } = await reconcile(i, await p.store.read(i.path), md);
  const m = dialog(p.app, "Unmatched highlights");
  const used = new Set(records(md).map((r) => r.id));
  for (const r of missing) {
    el(m.contentEl, "h3", "Previous passage");
    el(m.contentEl, "p", r.text);
    for (const item of items.filter((x) => !used.has(x.passage!))) {
      el(m.contentEl, "p", item.text);
      button(m.contentEl, "Match to this passage", async () => {
        await rememberPassage(
          p,
          { ...item, passage: r.id },
          undefined,
          "",
          true,
        );
        m.close();
        p.refresh();
      });
    }
  }
  el(
    m.contentEl,
    "p",
    "Leave unresolved to keep existing learning material unchanged.",
  );
}
export function classify(p: Pacer, i: Item, suggestion?: string) {
  const m = dialog(p.app, "Choose PACER type");
  const conflicts = i.reading?.conflicts ?? [];
  if (conflicts.length > 1)
    el(
      m.contentEl,
      "p",
      "Earlier types include " +
        conflicts.join(" and ") +
        ". Choose the type to use here. Earlier records stay intact.",
    );
  const choice = select(m.contentEl, i.title, types, suggestion || i.kind);
  button(
    m.contentEl,
    "Confirm classification",
    async () => {
      const kind = choice.value as Kind;
      if (i.passage || i.insight) await rememberPassage(p, i, kind);
      else {
        const f = p.store.file(i.path);
        if (!f) throw Error("Missing source");
        await p.app.fileManager.processFrontMatter(f, (fm) => {
          const tags = Array.isArray(fm.tags)
            ? fm.tags
            : fm.tags
              ? [fm.tags]
              : [];
          fm.tags = [
            ...tags.filter(
              (t: string) =>
                !types.some(
                  (k) => t.toLowerCase() === "pacer/" + k.toLowerCase(),
                ),
            ),
            "PACER/" + kind,
          ];
        });
      }
      i.kind = kind;
      p.remember();
      m.close();
      p.refresh();
    },
    true,
  );
}
export function develop(p: Pacer, i: Item, draft: string, connect = false) {
  const m = dialog(
    p.app,
    connect ? "Connect ideas" : "Develop a permanent note",
  );
  const box = m.contentEl;
  const title = !connect ? input(box, "Title · one idea") : null;
  const lead = !connect
    ? input(box, "Summary · up to three sentences", draft, true)
    : null;
  const details = !connect
    ? input(box, "Explain it in your own words", "", true)
    : null;
  const kind = !connect
    ? select(box, "Classification", ["Unclassified", ...types], i.kind)
    : null;
  const related = input(box, "Related note · optional");
  const id = crypto.randomUUID();
  const list = el(box, "datalist");
  list.id = id;
  related.setAttribute("list", id);
  const choices = p.store.index(p.c).filter((x) => x.path !== i.path);
  const suggest = () => {
    const term = related.value.toLowerCase();
    list.replaceChildren();
    for (const n of choices)
      if (n.path.toLowerCase().includes(term)) {
        el(list, "option").value = n.path;
        if (list.children.length === 50) break;
      }
  };
  related.oninput = suggest;
  suggest();
  const why = input(box, "Why are these ideas related?");
  const question = !connect ? input(box, "What remains unanswered?") : null;
  button(
    box,
    connect ? "Save connection" : "Create permanent note",
    async () => {
      if (related.value && !choices.some((x) => x.path === related.value))
        throw Error("Choose a related note from the list.");
      const ref = related.value
        ? wiki(related.value) + (why.value ? " because " + why.value : "")
        : "";
      if (connect) {
        if (!ref) throw Error("Choose a related note");
        if (i.passage || i.insight)
          await rememberPassage(p, i, undefined, "- see:: " + ref, false, true);
        else {
          const f = p.store.file(i.path);
          if (!f) throw Error("Missing source");
          await p.app.vault.process(
            f,
            (md) => md.trimEnd() + "\n- see:: " + safe(ref) + "\n",
          );
        }
      } else {
        const name = title!.value.trim();
        if (!name || /[\\/:*?"<>|#^[\]]/.test(name) || !lead!.value.trim())
          throw Error("Provide a valid note title and summary.");
        const path = p.c.paths[2] + "/" + name + ".md";
        const template = await p.store.read("6 - Templates/3_Note Template.md");
        const parts = template
          .replaceAll("\r", "")
          .match(/^---\n([^]*?)\n---\n([^]*)/);
        const fm = parts ? parseYaml(parts[1]) : { tags: ["type/note"] };
        Object.assign(fm, {
          lead: lead!.value,
          created: new Date().toISOString(),
          updated: new Date().toISOString(),
        });
        if (kind!.selectedIndex)
          fm.tags = [...(fm.tags ?? []), "PACER/" + kind!.value];
        const src =
          wiki(i.path) + (i.url ? " · [BookOrbit](" + i.url + ")" : "");
        const body = (
          parts?.[2] ??
          "# {{Title}}\n**Details**\n- \n# Back Matter\n- based_on::\n- see::\n- question::"
        )
          .replaceAll("{{Title}}", () => name)
          .replace(
            /\*\*Details\*\*[^]*?\n- *\n/,
            () => "**Details**\n" + details!.value + "\n",
          )
          .replace(/^- based_on::.*/m, () => "- based_on:: " + src)
          .replace(/^- see::.*/m, () => "- see:: " + ref)
          .replace(/^- question::.*/m, () => "- question:: " + question!.value);
        await p.store.write(path, "---\n" + stringifyYaml(fm) + "---\n" + body);
        if (i.passage || i.insight) {
          try {
            await rememberPassage(
              p,
              i,
              undefined,
              "- see:: " + wiki(path),
              false,
              true,
            );
          } catch {
            new Notice(
              "Permanent note saved. Open its source to add the connection manually.",
            );
          }
        }
      }
      m.close();
      new Notice("Saved");
    },
    true,
  );
}
export function bookSettings(p: Pacer, box: HTMLElement) {
  el(box, "h2", "BookOrbit · optional read-only access");
  const host = input(
    box,
    "Server base URL on this device",
    p.app.loadLocalStorage("pacer-server") ?? "",
  );
  const token = input(
    box,
    "Bearer token · leave blank to retain for same server",
  );
  token.setAttribute("type", "password");
  button(box, "Save connection", () => {
    const url = host.value.trim().replace(/\/$/, "");
    if (url && !/^https:\/\/[a-z0-9.\-:]+(\/[\w\-./]*)?$/i.test(url))
      throw Error("Use an HTTPS server.");
    if (url !== p.app.loadLocalStorage("pacer-server") || token.value)
      p.app.secretStorage.setSecret("pacer-bookorbit", token.value);
    p.app.saveLocalStorage("pacer-server", url);
    token.value = "";
    new Notice("Connection saved");
  });
}
export async function bookInfo(p: Pacer, i: Item) {
  const url = p.app.loadLocalStorage("pacer-server");
  if (!url) throw Error("Configure BookOrbit in PACER settings first.");
  if (!p.app.secretStorage.getSecret("pacer-bookorbit"))
    throw Error("Configure the BookOrbit access token.");
  const headers = {
    Authorization: "Bearer " + p.app.secretStorage.getSecret("pacer-bookorbit"),
  };
  const res = await requestUrl({
    url: url + "/api/v1/books/" + encodeURIComponent(i.book!),
    headers,
    method: "GET",
    throw: false,
  });
  if (res.status !== 200)
    throw Error("BookOrbit unavailable. Local reviews still work.");
  const m = dialog(p.app, "BookOrbit · " + i.title);
  button(m.contentEl, "Compare synced highlights with server", () =>
    checkAnnotations(p, i, m.contentEl),
  );
  const data = res.json;
  el(
    m.contentEl,
    "p",
    [
      data.title,
      data.readStatus?.status,
      data.pageCount && data.pageCount + " pages",
      data.description,
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

async function checkAnnotations(p: Pacer, i: Item, box: HTMLElement) {
  const server = p.app.loadLocalStorage("pacer-server");
  const token = p.app.secretStorage.getSecret("pacer-bookorbit");
  if (!server || !token || !i.book)
    throw Error("Configure the BookOrbit access token.");
  const items: Annotation[] = [];
  let page = 1;
  let more = true;
  while (more && box.isConnected) {
    const response = await requestUrl({
      url:
        server +
        "/api/v1/annotations?page=" +
        page +
        "&pageSize=50&status=active&sortBy=createdAt&sortDir=desc",
      headers: { Authorization: "Bearer " + token },
      method: "GET",
      throw: false,
    });
    if (response.status !== 200 || !Array.isArray(response.json?.items))
      throw Error(
        "Annotation lookup unavailable. Synced notes remain available.",
      );
    const rows: Annotation[] = response.json.items;
    items.push(...rows.filter((row) => String(row.bookId) === i.book));
    more =
      rows.length === 50 &&
      page < 100 &&
      page < (response.json.totalPages ?? Infinity);
    page++;
  }
  const local = i.reading
    ? (await p.catalog.get(p.c)).notes
        .filter(
          (n) =>
            n.reading?.account === i.reading?.account &&
            n.book === i.book &&
            n.reading?.original,
        )
        .map((n) => ({ text: n.reading!.original! }))
    : passages(await p.store.read(i.path));
  const matched = local.filter(
    (part) => annotationMatches(i.book!, part.text, items).length === 1,
  );
  el(
    box,
    "p",
    matched.length +
      " of " +
      local.length +
      " synced passages have one exact server match. Local notes remain unchanged.",
  );
  if (i.passage) {
    const matches = annotationMatches(
      i.book,
      i.reading?.original ?? i.text,
      items,
    );
    el(
      box,
      "p",
      matches.length === 1
        ? "Selected passage matched" +
            (matches[0].id != null ? " · ID " + matches[0].id : "")
        : "No unique match for this passage. Compare in BookOrbit.",
    );
  }
}
