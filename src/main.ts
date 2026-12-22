import {
  ItemView,
  Notice,
  Plugin,
  PluginSettingTab,
  WorkspaceLeaf,
} from "obsidian";
import {
  defaults,
  root,
  under,
  prompt,
  stages,
  types,
  type Config,
  type Item,
  type EventRow,
} from "./core";
import { Store } from "./store";
import { button, dialog, el, error, input, link, select } from "./ui";

import { cards, compose, recall } from "./recall";
import { customize, dashboard } from "./dashboard";
import { plan } from "./plan";
import {
  expand,
  rememberPassage,
  classify,
  develop,
  bookInfo,
  bookSettings,
} from "./develop";
import { assist, configure } from "./assistant";
import { enrolled, help, practice, install } from "./handbook";
import { guidePath, guides } from "./guides";
const home = "pacer-home",
  side = "pacer-context";
type Session = { queue: Item[]; at: number; draft: string };
export default class Pacer extends Plugin {
  c: Config = structuredClone(defaults);
  store!: Store;
  session?: Session;
  focus = false;
  private writing = false;

  async onload() {
    this.c = { ...this.c, ...(await this.loadData()) };
    this.store = new Store(this.app);
    this.session = this.app.loadLocalStorage("pacer-session") ?? undefined;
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
        if (ctx.file)
          assist(
            this,
            this.store.describe(ctx.file, this.c),
            editor.getSelection(),
          );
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
        if (this.session) {
          for (const i of this.session.queue) {
            if (i.path === old) i.path = file.path;
            if (i.card?.file === old) i.card.file = file.path;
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
      this.app.metadataCache.on("resolved", () => {
        if (!this.focus) this.refresh();
      }),
    );
    this.registerEvent(
      this.app.workspace.on("file-open", () => this.refresh(true)),
    );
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
    this.app.saveLocalStorage("pacer-session", this.session ?? null);
  }
  refresh(bar = false) {
    for (const l of this.app.workspace.getLeavesOfType(bar ? side : home)) {
      if (l.view instanceof View) void l.view.draw().catch(error);
    }
  }
  async notes() {
    return expand(this, this.store.index(this.c));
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
    if (!queue) {
      const h = await this.store.history();
      const now = Date.now();
      const notes = await this.notes();
      const tasks = enrolled(this, h);
      queue = plan(
        [...notes, ...tasks.filter((i) => !i.card)],
        [...(await cards(this, notes, h)), ...tasks.filter((i) => i.card)],
        h,
        this.c,
        now,
      ).queue;
    }
    if (!queue.length) {
      new Notice("Nothing due in this activity.");
      return;
    }
    this.session = { queue, at: 0, draft: "" };
    this.focus = true;
    this.remember();
    this.refresh();
  }
  async finish(i: Item, action: string, props: Partial<EventRow> = {}) {
    const s = this.session;
    if (!s || s.queue[s.at] !== i || this.writing) return;
    this.writing = true;
    try {
      if (!i.card) await rememberPassage(this, i);
      await this.store.record(i.id, action, props);
    } finally {
      this.writing = false;
    }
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
  async draw() {
    const p = this.p;
    const parent = this.contentEl;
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
      const i = p.store.describe(f, p.c);
      el(page, "h3", i.title);
      button(page, "Classify", () => classify(p, i));
      button(page, "Develop idea", () => develop(p, i, ""));
      button(page, "Create flashcard", () => compose(p, i));
      el(page, "p", prompt(i, p.c, 0));
      const mode = select(
        page,
        "Review eligibility",
        ["Follow rules", "Include", "Exclude"],
        Object.hasOwn(p.c.overrides, i.path)
          ? p.c.overrides[i.path]
            ? "Include"
            : "Exclude"
          : "Follow rules",
      );
      mode.onchange = async () => {
        if (mode.selectedIndex === 0) delete p.c.overrides[i.path];
        else p.c.overrides[i.path] = mode.selectedIndex === 1;
        await p.saveData(p.c);
        p.refresh();
      };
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
    const h = await p.store.history();
    const s = p.session;
    if (s && p.focus) {
      await this.exercise(page, s, h);
      return;
    }
    el(page, "h1", "Today");
    const items = await p.notes();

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
    await dashboard(p, page, items, h, panel);
  }
  async exercise(page: HTMLElement, s: Session, h: EventRow[]) {
    const p = this.p;
    const i = s.queue[s.at];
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
    button(work, "Preview source", () => {
      preview.hidden = !preview.hidden;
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
    if (i.passage)
      button(work, "Save reflection", async () => {
        if (!s.draft.trim()) throw Error("Write a reflection first");
        await rememberPassage(p, i, undefined, s.draft);
        new Notice("Reflection saved");
      });
    if (i.book && p.app.loadLocalStorage("pacer-server"))
      button(work, "Book information", () => bookInfo(p, i));
    button(work, "Create flashcard", () => compose(p, i, s.draft));
    button(work, "Open note", () => p.source(i));
    button(preview, "Close", () => {
      preview.hidden = true;
    });
    el(
      preview,
      "p",
      i.passage || i.guide !== undefined
        ? await p.store.body({ ...i, text: "" })
        : body,
    );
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
