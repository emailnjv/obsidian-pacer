import { App, TFile, getAllTags } from "obsidian";
import {
  clean,
  eligible,
  kindOf,
  root,
  safe,
  under,
  webLink,
  type Config,
  type EventRow,
  type Item,
} from "./core";

export function eventRows(text: string): EventRow[] {
  const out: EventRow[] = [];
  for (const line of text.split("\n")) {
    if (!line.startsWith("- {")) continue;
    const e = JSON.parse(line.slice(2));

    if (!e.id || !e.target || !Number.isFinite(e.at) || !e.action)
      throw Error("Invalid PACER review record");
    out.push(e);
  }

  return out;
}
export class Store {
  private cache = new Map<
    string,
    { mtime: number; size: number; events: EventRow[] }
  >();
  private device: string;
  constructor(readonly app: App) {
    this.device = app.loadLocalStorage("pacer-device") || crypto.randomUUID();
    app.saveLocalStorage("pacer-device", this.device);
  }
  get vault() {
    return this.app.vault;
  }
  file(path: string) {
    return this.vault.getFileByPath(path);
  }
  async read(path: string) {
    const f = this.file(path);

    return f ? this.vault.cachedRead(f) : "";
  }
  async write(path: string, content: string, append = false) {
    const dir = path.slice(0, path.lastIndexOf("/"));
    if (dir && !this.vault.getFolderByPath(dir))
      await this.vault.createFolder(dir);
    const file = this.file(path);
    if (file) {
      if (!append) throw Error("Note already exists. Choose another name.");
      await this.vault.append(file, safe(content));

      return file;
    }

    return this.vault.create(path, safe(content));
  }
  async record(target: string, action: string, props: Partial<EventRow> = {}) {
    const at = Date.now();
    const e = { ...props, id: crypto.randomUUID(), at, target, action };
    const path =
      root +
      "/Reviews/" +
      this.device +
      "/" +
      new Date(at).toISOString().slice(0, 7) +
      ".md";

    await this.write(path, "\n- " + JSON.stringify(e) + "\n", true);
    this.cache.delete(path);
  }
  async history() {
    const rows = new Map<string, EventRow>();
    for (const f of this.vault
      .getMarkdownFiles()
      .filter((f) => under(f.path, root + "/Reviews"))) {
      let saved = this.cache.get(f.path);
      if (
        !saved ||
        saved.mtime !== f.stat.mtime ||
        saved.size !== f.stat.size
      ) {
        saved = {
          mtime: f.stat.mtime,
          size: f.stat.size,
          events: eventRows(await this.vault.cachedRead(f)),
        };
        this.cache.set(f.path, saved);
      }
      for (const e of saved.events) rows.set(e.id, e);
    }

    return [...rows.values()].sort(
      (a, b) => a.at - b.at || a.id.localeCompare(b.id),
    );
  }
  describe(f: TFile, c: Config): Item {
    const m = this.app.metadataCache.getFileCache(f);
    const tags = m ? (getAllTags(m) ?? []).map((t) => t.slice(1)) : [];
    const fm = m?.frontmatter;
    const book =
      fm?.bookorbit_book_id != null ? String(fm.bookorbit_book_id) : undefined;

    return {
      path: f.path,
      id: book ? "book:" + book : f.path,
      stage: c.paths.findIndex((x) => under(f.path, x)),
      tags,
      title: f.basename,
      kind: kindOf(tags),
      text: "",
      book,
      url: webLink(fm?.bookorbit_url),
    };
  }
  index(c: Config) {
    return this.vault
      .getMarkdownFiles()
      .map((f) => this.describe(f, c))
      .filter((i) => eligible(i.path, i.tags, c));
  }
  async body(i: Item) {
    return i.text || clean(await this.read(i.path));
  }
}
