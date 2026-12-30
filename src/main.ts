import {
  ItemView,
  Notice,
  Plugin,
  PluginSettingTab,
  WorkspaceLeaf,
} from "obsidian";
import {
  defaults,
  settings,
  interval,
  root,
  under,
  prompt,
  stages,
  types,
  type Config,
  type Item,
  type EventRow,
} from "./core";
import { Catalog } from "./catalog";
import { destination } from "./workday";
import {
  preview,
  discoverySettings,
  originActions,
  rebuild,
  sendSelection,
} from "./integration-ui";
import { Store } from "./store";
import { button, dialog, el, error, input, link, select } from "./ui";

import { cards, compose, recall } from "./recall";
import { customize, dashboard } from "./dashboard";
import { plan } from "./plan";
import {
  rememberPassage,
  classify,
  develop,
  bookInfo,
  bookSettings,
} from "./develop";
import { assist, configure } from "./assistant";
import { activities, enrolled, help, practice, install } from "./handbook";
import { guidePath, guides } from "./guides";
const home = "pacer-home",
  side = "pacer-context";
type Reference = Pick<Item, "id" | "path" | "mode" | "guide">;
type Session = { queue: Reference[]; at: number; draft: string };
export default class Pacer extends Plugin {
  c: Config = structuredClone(defaults);
  store!: Store;
  catalog!: Catalog;
  saving = new Set<string>();
  private redraw?: number;
  session?: Session;
  focus = false;
  private writing = false;

  async onload() {
    this.c = settings((await this.loadData()) ?? {});
    this.store = new Store(this.app);
    this.catalog = new Catalog(this.store);
    this.session = this.app.loadLocalStorage("pacer-session") ?? undefined;
    if (this.session) this.remember();
    this.addCommand({
      id: "send-work",
      name: "Send selection to PACER",
      editorCallback: (editor, ctx) => {
        if (ctx.file)
          void sendSelection(this, ctx.file, editor.getSelection()).catch(
            error,
          );
      },
    });
    this.addCommand({
      id: "preview-upgrade",
      name: "Preview upgrade matches",
      callback: () => void preview(this).catch(error),
    });
    this.addCommand({
      id: "rebuild",
      name: "Rebuild learning index",
      callback: () => void rebuild(this).catch(error),
    });
    this.registerView(home, (l) => new View(l, this, false));
    this.registerView(side, (l) => new View(l, this, true));
    this.addRibbonIcon("layers", "Open PACER", () => this.open());
    this.addCommand({
      id: "home",
      name: "Open dashboard",
      callback: () => this.open(),
    });
    this.addCommand({
      id: "sidebar",
      name: "Open note sidebar",
      callback: () => this.open(true),
    });
    this.addCommand({
      id: "review",
      name: "Start or resume daily review",
      callback: async () => {
        await this.open();
        if (this.session) {
          this.focus = true;
          this.refresh();
        } else await this.start();
      },
    });
    this.addCommand({
      id: "make-card",
      name: "Create card from selection",
      editorCallback: (editor, ctx) => {
        if (ctx.file)
          compose(
            this,
            this.store.describe(ctx.file, this.c),
            editor.getSelection(),
          );
      },
    });
    this.addCommand({
      id: "ask",
      name: "AI assistance for selection",
      editorCallback: (editor, ctx) => {
        const file = ctx.file;
        const selection = editor.getSelection();
        if (file)
          void this.catalog
            .get(this.c)
            .then((data) => {
              const item = data.notes.find(
                (n) =>
                  n.path === file.path &&
                  (n.insight || n.reading?.quote !== undefined),
              );
              assist(
                this,
                item ?? this.store.describe(file, this.c),
                selection,
              );
            })
            .catch(error);
      },
    });
    this.registerMarkdownCodeBlockProcessor(
      "pacer-practice",
      async (source, el, ctx) => {
        const n = Number(source.trim());
        if (guides[n] && ctx.sourcePath === guidePath(n))
          await practice(this, n, el);
      },
    );
    this.addCommand({
      id: "handbook",
      name: "Install or update handbook",
      callback: () => install(this),
    });
    this.addSettingTab(new Preferences(this));
    this.registerEvent(
      this.app.vault.on("rename", (file, old) => {
        this.changed(old);
        this.changed(file.path);
        if (this.session) {
          for (const i of this.session.queue) {
            if (i.path === old) i.path = file.path;
            if (i.id === old) i.id = file.path;
          }
          this.remember();
        }
        if (Object.hasOwn(this.c.overrides, old)) {
          this.c.overrides[file.path] = this.c.overrides[old];
          delete this.c.overrides[old];
          void this.saveData(this.c);
        }
      }),
    );
    this.registerEvent(
      this.app.metadataCache.on("changed", (f) => this.changed(f.path)),
    );
    this.registerEvent(
      this.app.vault.on("create", (f) => this.changed(f.path)),
    );
    this.registerEvent(
      this.app.vault.on("modify", (f) => this.changed(f.path)),
    );
    this.registerEvent(
      this.app.vault.on("delete", (f) => this.changed(f.path)),
    );
    this.register(() => {
      window.clearTimeout(this.redraw);
      this.catalog.cancel();
    });
    this.registerEvent(
      this.app.metadataCache.on("resolved", () => {
        this.catalog.metadataReady();
        if (!this.focus) this.refresh();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("file-open", () => this.refresh(true)),
    );
  }
  changed(path: string) {
    this.catalog.invalidate(path);
    window.clearTimeout(this.redraw);
    this.redraw = window.setTimeout(() => {
      this.refresh(false, true);
      this.refresh(true);
    }, 400);
  }
  async open(bar = false) {
    const w = this.app.workspace;
    const type = bar ? side : home;
    const leaf =
      w.getLeavesOfType(type)[0] ??
      (bar ? w.getRightLeaf(false) : w.getLeaf("tab"));
    if (!leaf) return;
    if (leaf.view.getViewType() !== type)
      await leaf.setViewState({ type, active: true });
    await w.revealLeaf(leaf);
    this.refresh(bar);
  }
  remember() {
    const s = this.session;
    this.app.saveLocalStorage(
      "pacer-session",
      s
        ? {
            ...s,
            queue: s.queue.map(({ id, path, mode, guide }) => ({
              id,
              path,
              mode,
              guide,
            })),
          }
        : null,
    );
  }
  refresh(bar = false, background = false) {
    for (const l of this.app.workspace.getLeavesOfType(bar ? side : home)) {
      if (l.view instanceof View) void l.view.draw(background).catch(error);
    }
  }
  private cached?: ReturnType<Pacer["prepare"]>;
  private currentData?: ReturnType<Catalog["get"]>;
  private settingsKey = "";
  async prepare() {
    const data = await this.catalog.get(this.c);
    const tasks = enrolled(this, data.history);
    const deck = [
      ...(await cards(
        this,
        data.notes,
        data.history,
        data.aliases,
        data.events,
      )),
      ...tasks.filter((i) => i.card),
    ];
    const index = new Map(
      [...data.notes, ...data.words, ...deck, ...tasks].map((i) => [i.id, i]),
    );
    return { data, deck, tasks, index };
  }
  prepared() {
    const current = this.catalog.get(this.c),
      key = JSON.stringify(this.c.enrolled);
    if (
      !this.cached ||
      this.currentData !== current ||
      this.settingsKey !== key
    ) {
      this.currentData = current;
      this.settingsKey = key;
      this.cached = this.prepare().catch((e) => {
        this.cached = undefined;
        throw e;
      });
    }
    return this.cached;
  }
  async library() {
    const { data, deck, tasks } = await this.prepared();
    return {
      data,
      deck,
      ...plan(
        [...data.notes, ...tasks.filter((i) => !i.card)],
        deck,
        data.history,
        this.c,
        Date.now(),
        data.words,
        data.events,
      ),
    };
  }
  async resolve(ref: Reference) {
    const { index, data } = await this.prepared();
    const id = data.aliases.get(ref.id) ?? ref.id;
    const i =
      index.get(id) ??
      (ref.guide !== undefined
        ? activities(ref.guide, data.history).find((i) => i.id === id)
        : undefined);
    if (!i || (i.guide !== undefined && !this.store.file(i.path))) return;
    return { ...i, mode: ref.mode };
  }
  async check(i: Item) {
    const current = await this.resolve(i);
    if (
      !current ||
      current.id !== i.id ||
      current.path !== i.path ||
      current.modified !== i.modified ||
      current.revision !== i.revision ||
      current.card?.round !== i.card?.round ||
      current.card?.a !== i.card?.a ||
      current.card?.q !== i.card?.q ||
      current.text !== i.text
    ) {
      this.refresh();
      new Notice("Source or schedule changed. Check the refreshed review.");
      return;
    }
    return current;
  }
  async start(queue?: Item[]) {
    if (this.session && !queue) {
      this.focus = true;
      this.refresh();
      return;
    }
    if (this.session) {
      new Notice("Finish or end the current session first.");
      return;
    }
    if (!queue) queue = (await this.library()).queue;
    if (!queue.length) {
      new Notice("Nothing due in this activity.");
      return;
    }
    this.session = {
      queue: queue.map(({ id, path, mode, guide }) => ({
        id,
        path,
        mode,
        guide,
      })),
      at: 0,
      draft: "",
    };
    this.focus = true;
    this.remember();
    this.refresh();
  }
  async finish(i: Item, action: string, props: Partial<EventRow> = {}) {
    const s = this.session;
    if (!s || this.writing) return;
    const ref = s.queue[s.at];
    this.writing = true;
    try {
      const current = await this.check(i);
      if (
        !current ||
        this.session !== s ||
        s.queue[s.at] !== ref ||
        (await this.resolve(ref))?.id !== i.id
      )
        return;
      if (!i.card) await rememberPassage(this, i);
      await this.store.record(i.id, action, {
        ...props,
        revision: i.word ? i.revision : undefined,
        interval: i.reading ? interval(i, this.c) : undefined,
      });
      this.catalog.invalidateHistory();
    } finally {
      this.writing = false;
    }
    this.advance(s);
  }
  advance(s: Session) {
    if (this.session !== s) return;
    s.at++;
    s.draft = "";
    if (s.at >= s.queue.length) {
      this.session = undefined;
      this.focus = false;
      new Notice("Session complete");
    }
    this.remember();
    this.refresh();
  }
  async openPath(path: string, section = "", anchor = "") {
    if (!this.store.file(path)) throw Error("Source unavailable.");
    await this.app.workspace.openLinkText(
      destination(path, section, anchor),
      path,
      "tab",
    );
  }
  async source(i: Item) {
    const f = this.store.file(i.path);
    if (!f) throw Error("Source unavailable. Check its path or sync status.");
    await this.app.workspace.getLeaf("tab").openFile(f);
  }
}

class View extends ItemView {
  constructor(
    l: WorkspaceLeaf,
    readonly p: Pacer,
    readonly bar: boolean,
  ) {
    super(l);
  }
  getViewType() {
    return this.bar ? side : home;
  }
  getDisplayText() {
    return this.bar ? "PACER · Note" : "PACER";
  }
  getIcon() {
    return "layers";
  }
  async onOpen() {
    await this.draw();
  }
  private drawn = 0;
  private readonly searches = new Map<string, string>();
  private displayed?: { ref: Reference; snapshot?: string };
  async draw(background = false) {
    const p = this.p;
    const previous = this.displayed;
    // An unrelated vault write must not detach the draft editor or hide a revealed answer.
    if (
      background &&
      previous &&
      p.focus &&
      p.session?.queue[p.session.at] === previous.ref
    ) {
      const current = await p.resolve(previous.ref);
      if (
        previous !== this.displayed ||
        previous.snapshot === JSON.stringify(current)
      )
        return;
    }
    const draw = ++this.drawn;
    this.displayed = undefined;
    const parent = this.contentEl;
    const active = parent.querySelector<HTMLInputElement>(
      "input[data-pacer-section]:focus",
    );
    const cursor = active && {
      section: active.dataset.pacerSection,
      start: active.selectionStart,
      end: active.selectionEnd,
    };
    parent.replaceChildren();
    const page = el(parent, "div", "", "pacer");
    el(
      page,
      "small",
      this.bar ? "PACER  /  CURRENT NOTE" : "PACER  /  LEARNING WORKSPACE",
    );
    if (this.bar) {
      const f = this.app.workspace.getActiveFile();
      if (!f || f.extension !== "md" || under(f.path, root)) {
        el(page, "p", "Open a Markdown note to see its learning tools.");
        return;
      }
      const state = await p.catalog.get(p.c);
      if (draw !== this.drawn) return;
      const i = state.notes.find(
        (item) =>
          item.path === f.path &&
          (!item.reading?.collection || item.reading.quote !== undefined),
      );
      const mode = select(
        page,
        "Review eligibility",
        ["Follow rules", "Include", "Exclude"],
        Object.hasOwn(p.c.overrides, f.path)
          ? p.c.overrides[f.path]
            ? "Include"
            : "Exclude"
          : "Follow rules",
      );
      mode.onchange = async () => {
        if (mode.selectedIndex === 0) delete p.c.overrides[f.path];
        else p.c.overrides[f.path] = mode.selectedIndex === 1;
        await p.saveData(p.c);
        p.refresh();
        p.refresh(true);
      };
      if (!i) {
        const related = [...state.notes, ...state.words].filter(
          (item) => item.reading?.collection === f.path || item.path === f.path,
        );
        el(page, "h3", f.basename);
        el(
          page,
          "p",
          related.length
            ? related.length + " individual reviews"
            : "This note is outside whole-note review.",
        );
        for (const item of related.slice(0, 12))
          button(page, item.title, async () => {
            await p.open();
            await p.start([item]);
          });
        if (state.works.some((w) => w.source.path === f.path))
          el(
            page,
            "p",
            "Select text and run Send selection to PACER, or check Workday on the dashboard.",
          );
        button(page, "Open dashboard", () => p.open());
        return;
      }
      el(page, "h3", i.title);
      button(page, "Classify", () => classify(p, i));
      button(page, "Develop idea", () => develop(p, i, ""));
      button(page, "Create flashcard", () => compose(p, i));
      el(page, "p", prompt(i, p.c, 0));
      button(
        page,
        "Review this note",
        async () => {
          await p.open();
          await p.start([i]);
        },
        true,
      );
      button(page, "Open dashboard", () => p.open());

      return;
    }
    const data = await p.catalog.get(p.c);
    if (draw !== this.drawn) return;
    const h = data.history;
    const s = p.session;
    if (s && p.focus) {
      await this.exercise(page, s, h, draw);
      return;
    }
    el(page, "h1", "Today");
    const library = await p.library();
    if (draw !== this.drawn) return;
    const items = library.data.notes;

    const panel = el(page, "section", "", "pacer-panel");
    el(panel, "h2", s ? "Continue your review" : "Daily review");
    el(
      panel,
      "p",
      s
        ? `${s.at} of ${s.queue.length} complete`
        : `${items.length} eligible notes and passages`,
    );
    if (s) {
      const meter = el(panel, "progress");
      meter.max = s.queue.length;
      meter.value = s.at;
    }
    button(
      panel,
      s ? "Resume session" : "Start daily review",
      () => p.start(),
      true,
    );
    if (s)
      button(panel, "End session", () => {
        const m = dialog(
          this.app,
          "End this session and discard the current draft?",
        );
        button(m.contentEl, "End session", () => {
          p.session = undefined;
          p.focus = false;
          p.remember();
          m.close();
          p.refresh();
        });
      });
    button(panel, "Handbook", () => help(p, 0));
    button(panel, "Note sidebar", () => p.open(true));
    await dashboard(p, page, library, panel, this.searches);
    const doc = page.ownerDocument;
    if (cursor && draw === this.drawn && doc.activeElement === doc.body) {
      const target = [
        ...page.querySelectorAll<HTMLInputElement>("input[data-pacer-section]"),
      ].find((el) => el.dataset.pacerSection === cursor.section);
      target?.focus({ preventScroll: true });
      target?.setSelectionRange(cursor.start, cursor.end);
    }
  }
  async exercise(page: HTMLElement, s: Session, h: EventRow[], draw: number) {
    const p = this.p;
    const ref = s.queue[s.at];
    const i = await p.resolve(ref);
    if (draw !== this.drawn) return;
    this.displayed = { ref, snapshot: JSON.stringify(i) };
    if (!i) {
      el(page, "h2", "Review unavailable");
      el(
        page,
        "p",
        "Check sync, exclusions or upgrade matches. Your draft is still on this device.",
      );
      const draft = input(page, "Recover draft", s.draft, true);
      draft.oninput = () => {
        s.draft = draft.value;
        p.remember();
      };
      button(page, "Pause", () => {
        p.focus = false;
        p.refresh();
      });
      button(page, "Skip without grading", () => {
        if (s.draft) throw Error("Copy and clear the draft first.");
        p.advance(s);
      });
      return;
    }
    const head = el(page, "div", "", "pacer-row");
    el(
      head,
      "small",
      `${s.at + 1} / ${s.queue.length} · ${stages[i.stage] ?? "Note"} · ${i.kind ?? "Unclassified"}`,
    );
    button(head, "Pause", () => {
      p.focus = false;
      p.refresh();
    });
    el(page, "h2", i.title);
    const meter = el(page, "progress");
    meter.max = s.queue.length;
    meter.value = s.at;
    if (i.mode) el(page, "small", i.mode);
    if (i.notice) el(page, "p", i.notice, "pacer-panel");
    if (i.card) {
      recall(p, page, i);
      return;
    }
    el(
      page,
      "p",
      i.guide !== undefined
        ? i.text
        : i.mode === "Classify"
          ? "What will you do with this idea? Choose its PACER type or keep it unclassified."
          : i.mode === "Connect"
            ? "Which other idea does this explain or challenge? Use Connect to record why."
            : i.mode === "Develop"
              ? "Describe one reusable idea in your own words, then choose Develop idea."
              : i.book && !i.passage
                ? "Synthesize the book. What ideas changed your thinking, and what will you apply?"
                : prompt(i, p.c, h.filter((e) => e.target === i.id).length),
      "pacer-prompt",
    );
    const body = await p.store.body(i);
    const columns = el(page, "div", "", "pacer-columns");
    const work = el(columns, "div");
    if (i.guide === undefined)
      el(work, "p", body.slice(0, 320) || "No preview available.");
    const draft = input(work, "Your thoughts · temporary draft", s.draft, true);
    draft.oninput = () => {
      s.draft = draft.value;
      p.remember();
    };
    const preview = el(columns, "aside", "", "pacer-preview");
    preview.hidden = true;
    button(work, "Preview source", async () => {
      if (!preview.hidden) {
        preview.hidden = true;
        return;
      }
      const fresh = await p.check(i);
      if (!fresh) return;
      const r = fresh.reading;
      const text = r
        ? [r.quote, r.original !== r.quote ? r.original : ""]
            .filter(Boolean)
            .join("\n\nCurrent highlight\n")
        : fresh.insight
          ? fresh.insight.original
          : await p.store.body({ ...fresh, text: "" });
      preview.replaceChildren();
      button(preview, "Close", () => {
        preview.hidden = true;
      });
      el(preview, "p", text || "No preview available.");
      preview.hidden = false;
    });
    button(work, "AI assistance", () =>
      assist(p, i, s.draft || work.ownerDocument.getSelection()?.toString()),
    );
    if (i.guide === undefined) button(work, "Classify", () => classify(p, i));
    button(work, "Activity help", () =>
      help(
        p,
        i.guide ??
          (i.mode === "Classify"
            ? 5
            : i.mode === "Develop"
              ? 6
              : i.mode === "Connect"
                ? 7
                : i.book
                  ? 14
                  : 4),
      ),
    );
    if (i.guide === undefined)
      button(work, "Connect", () => develop(p, i, s.draft, true));
    button(work, "Develop idea", () => develop(p, i, s.draft));
    if (i.passage || i.insight)
      button(work, "Save reflection", async () => {
        if (!s.draft.trim()) throw Error("Write a reflection first");
        await rememberPassage(p, i, undefined, s.draft);
        new Notice("Reflection saved");
      });
    if (i.book && p.app.loadLocalStorage("pacer-server"))
      button(work, "Book information", () => bookInfo(p, i));
    button(work, "Create flashcard", () => compose(p, i, s.draft));
    button(work, "Open note", () => p.source(i));
    originActions(p, work, i);
    if (i.url) link(work, "Open in BookOrbit", i.url);
    const actions = el(page, "div", "", "pacer-actions");
    for (const action of ["Next", "Sooner", "Less often"])
      button(actions, action, () => p.finish(i, action), action === "Next");
    button(actions, "Snooze", () => {
      const m = dialog(this.app, "Snooze until");
      const d = input(m.contentEl, "Date");
      d.setAttribute("type", "date");
      button(
        m.contentEl,
        "Snooze",
        async () => {
          const until = new Date(d.value + "T00:00").getTime();
          if (!(until > Date.now())) throw Error("Choose a future date");
          await p.finish(i, "Snooze", { until });
          m.close();
        },
        true,
      );
    });
  }
}
class Preferences extends PluginSettingTab {
  constructor(readonly p: Pacer) {
    super(p.app, p);
  }
  display() {
    this.containerEl.replaceChildren();
    const page = el(this.containerEl, "div", "", "pacer");
    const c = this.p.c;
    configure(this.p, page);
    bookSettings(this.p, page);
    customize(this.p, page);
    discoverySettings(this.p, page);
    el(page, "h2", "Review rules");
    for (const key of ["include", "exclude", "allow", "block"] as const) {
      const e = input(
        page,
        {
          include: "Additional folders",
          exclude: "Excluded folders",
          allow: "Include tags",
          block: "Exclude tags",
        }[key] + " · comma separated",
        c[key],
      );
      e.onchange = () => {
        c[key] = e.value;
        void this.p.saveData(c);
      };
    }
    const fallback = select(
      page,
      "Unmatched notes",
      ["Exclude", "Include"],
      c.fallback ? "Include" : "Exclude",
    );
    fallback.onchange = () => {
      c.fallback = !!fallback.selectedIndex;
      void this.p.saveData(c);
    };
    el(page, "h2", "Stages and activities");
    el(
      page,
      "p",
      "Intervals average the stage and type values. Separate prompts with |.",
    );
    stages.forEach((name, n) => {
      const path = input(page, name + " folder", c.paths[n]);
      path.onchange = () => {
        c.paths[n] = path.value.trim();
        void this.p.saveData(c);
      };
      const d = input(page, name + " days", String(c.days[n]));
      d.onchange = () => {
        c.days[n] = Math.max(1, Number(d.value) || 7);
        void this.p.saveData(c);
      };
    });
    types.forEach((k, n) => {
      const e = input(page, k, c.prompts[k], true);
      e.onchange = () => {
        c.prompts[k] = e.value;
        void this.p.saveData(c);
      };
      const d = input(page, k + " days", String(c.typeDays[n]));
      d.onchange = () => {
        c.typeDays[n] = Math.max(1, Number(d.value) || 7);
        void this.p.saveData(c);
      };
    });
  }
  hide() {
    this.p.refresh();
  }
}
