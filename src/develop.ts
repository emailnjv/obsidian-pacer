import { Notice, parseYaml, stringifyYaml, requestUrl } from "obsidian";
import {
  annotationMatches,
  passages,
  type Annotation,
  learningPath,
  reconcile,
  records,
} from "./books";
import { types, typeUses, safe, type Item, type Kind } from "./core";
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
  el(
    m.contentEl,
    "p",
    "Compare each saved highlight with the current passages. Match only the same passage to keep its review history. Close this window to leave the others unchanged.",
  );
  const used = new Set(records(md).map((r) => r.id));
  for (const r of missing) {
    el(m.contentEl, "h3", "Saved highlight");
    el(m.contentEl, "p", r.text);
    for (const item of items.filter((x) => !used.has(x.passage!))) {
      el(m.contentEl, "p", item.text);
      button(
        m.contentEl,
        "Match this passage",
        async () => {
          await rememberPassage(
            p,
            { ...item, passage: r.id },
            undefined,
            "",
            true,
          );
          m.close();
          new Notice("Highlight matched.");
          p.refresh();
        },
        false,
        item.text,
      );
    }
  }
}
function destination(i: Item) {
  if (i.insight) return "this work insight";
  if (i.reading?.quote !== undefined) return "this quote note";
  if (i.passage) return "the PACER note for this highlight";
  return "this note";
}
export function classify(p: Pacer, i: Item, suggestion?: string) {
  const m = dialog(p.app, "Choose a PACER type");
  el(m.contentEl, "h3", i.title);
  el(
    m.contentEl,
    "p",
    "How will you use this idea? PACER saves your choice in " +
      destination(i) +
      ".",
  );
  const examples = el(m.contentEl, "ul");
  for (const t of types) el(examples, "li", t + " · " + typeUses[t]);
  const conflicts = i.reading?.conflicts ?? [];
  if (conflicts.length > 1)
    el(
      m.contentEl,
      "p",
      "Earlier reviews used different types (" +
        conflicts.join(", ") +
        "). Your choice keeps the earlier records intact.",
    );
  if (suggestion)
    el(
      m.contentEl,
      "p",
      "AI suggestion · " + suggestion + ". Check it before saving.",
    );
  const choice = select(
    m.contentEl,
    "PACER type",
    ["Choose a type", ...types],
    suggestion || i.kind,
  );
  choice.options[0].value = "";
  choice.options[0].disabled = true;
  choice.required = true;
  button(
    m.contentEl,
    "Save PACER type",
    async () => {
      if (choice.selectedIndex < 1) throw Error("Choose a PACER type first.");
      const kind = choice.value as Kind;
      if (i.passage || i.insight) await rememberPassage(p, i, kind);
      else {
        const f = p.store.file(i.path);
        if (!f)
          throw Error(
            "The note is unavailable. Reopen it to choose a PACER type.",
          );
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
      new Notice("PACER type saved.");
      p.refresh();
    },
    true,
  );
}
export function develop(p: Pacer, i: Item, draft: string, connect = false) {
  const m = dialog(p.app, connect ? "Connect ideas" : "Create permanent note");
  const box = m.contentEl;
  el(
    box,
    "p",
    connect
      ? "Choose a related note. PACER adds the link and your reason to " +
          destination(i) +
          ". Your draft stays in the review."
      : "Give one idea a title and summarize it in your own words. Aim for one to three sentences.",
  );
  const title = !connect ? input(box, "Title") : null;
  const lead = !connect ? input(box, "Summary", draft, true) : null;
  if (title && lead) title.required = lead.required = true;
  const details = !connect ? input(box, "Details (optional)", "", true) : null;
  const kind = !connect
    ? select(box, "PACER type", ["Unclassified", ...types], i.kind)
    : null;
  const related = input(
    box,
    connect ? "Related note" : "Related note (optional)",
  );
  related.required = connect;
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
  const why = input(box, "Complete “because…” (optional)");
  const question = !connect ? input(box, "Open question (optional)") : null;
  button(
    box,
    connect ? "Save connection" : "Create permanent note",
    async () => {
      if (
        (connect || why.value.trim() || related.value) &&
        !choices.some((x) => x.path === related.value)
      )
        throw Error("Choose a related note from the list.");
      const ref = related.value
        ? wiki(related.value) + (why.value ? " because " + why.value : "")
        : "";
      if (connect) {
        if (i.passage || i.insight)
          await rememberPassage(p, i, undefined, "- see:: " + ref, false, true);
        else {
          const f = p.store.file(i.path);
          if (!f)
            throw Error(
              "The note is unavailable. Reopen it to add a connection.",
            );
          await p.app.vault.process(
            f,
            (md) => md.trimEnd() + "\n- see:: " + safe(ref) + "\n",
          );
        }
      } else {
        const name = title!.value.trim();
        if (!name) throw Error("Enter a title for the permanent note.");
        const invalid = name.match(/[\\/:*?"<>|#^[\]]/);
        if (invalid)
          throw Error("Remove “" + invalid[0] + "” from the note title.");
        if (!lead!.value.trim())
          throw Error("Summarize the idea before creating the note.");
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
            m.close();
            return;
          }
        }
      }
      m.close();
      new Notice(connect ? "Connection saved." : "Permanent note created.");
    },
    true,
  );
}
export function bookSettings(p: Pacer, box: HTMLElement) {
  el(box, "h2", "BookOrbit lookups");
  el(
    box,
    "p",
    "Connect on this device to look up book details and compare highlights. PACER only reads from BookOrbit. You can review imported notes offline.",
  );
  const host = input(
    box,
    "BookOrbit server URL (HTTPS)",
    p.app.loadLocalStorage("pacer-server") ?? "",
  );
  const token = input(box, "Bearer token");
  token.setAttribute("type", "password");
  el(
    box,
    "small",
    "Leave the token blank to keep it for the same server. Changing the URL clears the old token. Clear the URL and save to disconnect.",
  );
  button(box, "Save BookOrbit settings", () => {
    const url = host.value.trim().replace(/\/$/, "");
    if (url && !/^https:\/\/[a-z0-9.\-:]+(\/[\w\-./]*)?$/i.test(url))
      throw Error("Use an HTTPS URL for the BookOrbit server.");
    if (url !== p.app.loadLocalStorage("pacer-server") || token.value)
      p.app.secretStorage.setSecret("pacer-bookorbit", token.value);
    p.app.saveLocalStorage("pacer-server", url);
    token.value = "";
    new Notice(url ? "BookOrbit settings saved." : "BookOrbit disconnected.");
  });
}
export async function bookInfo(p: Pacer, i: Item) {
  const url = p.app.loadLocalStorage("pacer-server");
  if (!url)
    throw Error("Enter the BookOrbit server URL in PACER settings first.");
  if (!p.app.secretStorage.getSecret("pacer-bookorbit"))
    throw Error("Enter the BookOrbit bearer token in PACER settings.");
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
  button(m.contentEl, "Compare highlights with BookOrbit", () =>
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
    throw Error(
      "Check the BookOrbit server URL and bearer token in PACER settings.",
    );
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
        "PACER could not load BookOrbit highlights. You can still review imported notes.",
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
    "Highlights with one matching passage in BookOrbit · " +
      matched.length +
      " of " +
      local.length +
      ". Your notes are unchanged.",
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
        ? "This highlight has one match" +
            (matches[0].id != null ? " · ID " + matches[0].id : "")
        : "PACER could not identify a single match for this highlight. Check it in BookOrbit.",
    );
  }
}
