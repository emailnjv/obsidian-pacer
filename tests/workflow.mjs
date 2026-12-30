import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const workday = createRequire(
  new URL("../../obsidian-workday/package.json", import.meta.url),
);
const { JSDOM } = workday("jsdom");
const model = workday("./src/model.js");
const { YAML } = model;
const { window } = new JSDOM("<body></body>");
global.window = window;
const doc = window.document;
const notices = [],
  commands = {},
  views = {},
  local = new Map(),
  files = new Map(),
  opened = [];
let network = 0,
  version = 0;
class Plugin {
  constructor() {
    this.app = app;
  }
  async loadData() {
    return { weights: [35, 20, 20, 10, 10, 5] };
  }
  registerView(t, v) {
    views[t] = v;
  }
  addCommand(c) {
    commands[c.id] = c;
  }
  register() {}
  registerEvent() {}
  addRibbonIcon() {}
  addSettingTab() {}
  registerMarkdownCodeBlockProcessor() {}
}
class Modal {
  constructor() {
    this.contentEl = doc.createElement("article");
    this.titleEl = doc.createElement("h1");
  }
  open() {
    doc.body.append(this.contentEl);
  }
  close() {
    this.contentEl.remove();
  }
}
class ItemView {
  constructor() {
    this.app = app;
    this.contentEl = doc.createElement("main");
    doc.body.append(this.contentEl);
  }
}
const mock = {
  Plugin,
  ItemView,
  Modal,
  Notice: class {
    constructor(s) {
      notices.push(s);
    }
  },
  PluginSettingTab: class {},
  getAllTags: (m) => (m.frontmatter.tags ?? []).map((t) => "#" + t),
  parseYaml: YAML.parse,
  stringifyYaml: YAML.stringify,
  setIcon() {},
  requestUrl: () => {
    network++;
    throw Error("No network");
  },
};
const put = (path, md) => {
  const f = {
    path,
    extension: "md",
    basename: path.split("/").at(-1).slice(0, -3),
    stat: { mtime: ++version, size: md.length },
    md,
    fm: model.read(md).fm,
  };
  files.set(path, f);
  return f;
};
const file = (p) => files.get(p),
  read = (f) => file(f.path).md;
const app = {
  saveLocalStorage: (k, v) => local.set(k, structuredClone(v)),
  loadLocalStorage: (k) => structuredClone(local.get(k)),
  vault: {
    on() {},
    getMarkdownFiles: () => [...files.values()],
    getFileByPath: file,
    getFolderByPath: () => true,
    read,
    cachedRead: read,
    create: async (p, s) => {
      assert.ok(!file(p));
      return put(p, s);
    },
    append: (f, s) => put(f.path, read(f) + s),
    process: (f, update) => put(f.path, update(read(f))),
  },
  metadataCache: {
    on() {},
    getFileCache: (f) => ({ frontmatter: f.fm }),
    getFirstLinkpathDest: (ref) => file(ref + ".md"),
  },
  workspace: {
    on() {},
    getLeavesOfType: () => [],
    openLinkText: (p) => opened.push(p),
    getLeaf: () => ({ openFile: (f) => opened.push(f.path) }),
  },
};
function load(file) {
  const out = {};
  new Function(
    "module",
    "require",
    fs.readFileSync(path.join("dist", file), "utf8"),
  )(out, (id) => {
    assert.equal(id, "obsidian");
    return mock;
  });
  return new out.exports.default();
}
const click = async (label, root = doc) => {
  const b = [...root.querySelectorAll("button")].find(
    (b) => b.textContent === label,
  );
  assert.ok(b, "missing " + label + " in " + root.textContent?.slice(0, 240));
  await b.onclick();
};
const first = () => doc.querySelector("article");
const quote = "2 - Literature/Quotes/Example.md",
  collection = "2 - Literature/Sources/Book/highlights/Highlights.md",
  meeting = "4 - Project/Roobet/Meetings/Example.md";
const account = "https://example.org#nick",
  words = "2 - Literature/Sources/Vocabulary/Bank.md";
const logs = "8 - Pacer/Reviews/android/2026-10.md";
const legacy = "8 - Pacer/Books/7 - Learning.md";
const entry = {
  id: "f",
  word: "bank",
  status: "active",
  language: "en",
  revision: 3,
  defined: true,
  sources: [{ id: "s", hasContext: true, present: true, title: "Savings" }],
};
const seedWord = () =>
  put(
    words,
    model.write(
      {
        bo_kind: "vocabulary",
        bo_account: account,
        bo_key: "vocabulary:bank",
        bo_entries: [
          entry,
          { ...entry, id: "r", sources: [] },
          { ...entry, id: "m", defined: false, sources: [] },
        ].map((e) => JSON.stringify(e)),
      },
      ["definition-f", "definition-r", "passage-s"]
        .map(
          (name, n) =>
            "<!-- orbit:" +
            name +
            " -->\n" +
            ["Money", "Water", "> Savings account"][n] +
            "\n<!-- /orbit:" +
            name +
            " -->",
        )
        .join("\n"),
    ),
  );
(async () => {
  const lit = await import("../../obsidian-bookorbit-sync/src/core.ts");
  const highlights = lit.merge(
    "",
    [
      { id: 50, bookId: 7, text: "First idea" },
      { id: 51, bookId: 7, text: "Other idea" },
    ],
    "https://example.org",
    lit.templates.highlight,
  );
  put(
    collection,
    model.write(
      {
        bo_kind: "collection",
        bo_account: account,
        bo_id: 7,
        bo_key: "collection:7",
        bo_source: "article:7",
        bookorbit_book_id: 7,
        bo_active: [50, 51],
      },
      highlights.body,
    ),
  );
  put(
    legacy,
    "Source: [[" +
      collection.slice(0, -3) +
      "]]\n\n## Highlight ^earlier\n> First idea\nReader: \nType: PACER/Conceptual\n\nA personal reflection\n",
  );
  const prior = {
    id: "A",
    target: "highlight:earlier",
    action: "Next",
    at: Date.now() - 900000000,
  };
  put(logs, "- " + JSON.stringify(prior) + "\n");
  const log2 = "8 - Pacer/Reviews/tablet/2026-10.md";
  put(log2, "- " + JSON.stringify(prior) + "\n- {broken}\n");
  put(
    meeting,
    model.write(
      { workday_version: 1, meeting_id: "mid", tags: ["type/meeting", "work"] },
      model
        .meetingBody("Example meeting", "Invitation")
        .replace(
          "## Decisions",
          "## Decisions\n- Keep identifiers stable.\n- Make retries safe.",
        ),
    ),
  );
  put(
    "8 - Pacer/Flashcards/Daily.md",
    "Source: [[3 - Permanent/Daily/Gone]]\n\n## Card ^mycard\n\n**Q** What?\n\n**A** That.\n",
  );
  seedWord();
  const initial = new Map([...files].map(([p, f]) => [p, f.md]));
  let p = load("pacer/main.js");
  await p.onload();
  let snap = await p.library();
  assert.equal(snap.data.notes.length, 2, JSON.stringify(snap.data.errors));
  assert.equal(snap.deck.length, 1);
  assert.equal(snap.data.missing.length, 1);
  assert.equal(snap.data.words.length, 2);
  assert.equal(snap.data.inbox.length, 2);
  assert.equal(snap.data.pending.length, 1);
  assert.equal(snap.data.errors.length, 1);
  assert.equal(snap.data.history.length, 1);
  assert.equal(files.size, initial.size);
  let view = views["pacer-home"]({});
  await view.draw();
  await click("Upgrade matches · 1", view.contentEl);
  await click("Apply selected matches", first());
  snap = await p.library();
  assert.equal(snap.data.pending.length, 0, notices.join(","));
  const target = snap.data.notes[0].id;
  assert.equal(snap.data.events.get(target).length, 1);
  await p.start([snap.data.notes[0]]);
  await view.draw();
  const draft = view.contentEl.querySelector("textarea");
  draft.value = "My saved reflection";
  draft.oninput();
  draft.focus();
  const refreshDuringReview = async () => {
    put("1 - Fleeting/Background.md", "Unrelated sync");
    p.catalog.invalidate("1 - Fleeting/Background.md");
    await view.draw(true);
  };
  await refreshDuringReview();
  assert.equal(doc.activeElement, draft);
  assert.equal(view.contentEl.querySelector("textarea"), draft);
  await click("Pause", view.contentEl);
  assert.ok(!JSON.stringify(local.get("pacer-session")).includes("First idea"));
  put("2 - Literature/Other.md", "Another idea.");
  put(
    quote,
    model.write(
      {
        bo_kind: "quote",
        bo_account: account,
        bo_id: 7,
        bo_annotation: 50,
        bo_key: "quote:50",
        tags: ["type/quote"],
      },
      "# Title\n\n> [!QUOTE]\n> First idea\n\n## Interpretation\n\nInitial text.\n\n## Connections\n\n---\n# Back Matter\n",
    ),
  );
  p = load("pacer/main.js");
  await p.onload();
  view = views["pacer-home"]({});
  await p.start();
  await view.draw();
  assert.match(view.contentEl.textContent, /Initial text/);
  assert.equal(
    view.contentEl.querySelector("textarea").value,
    "My saved reflection",
  );
  await click("Save reflection", view.contentEl);
  await view.draw();
  await click("Save reflection", view.contentEl);
  assert.equal(
    file(quote).md.split("My saved reflection").length,
    2,
    notices.join(","),
  );
  await click("Classify", view.contentEl);
  first().querySelector("select").value = "Evidence";
  await click("Confirm classification", first());
  assert.equal(file(quote).fm.information_type, "Evidence");
  assert.equal((await p.library()).data.byId.get(target).notice, undefined);
  await view.draw();
  await click("Connect", view.contentEl);
  const [related, why] = first().querySelectorAll("input");
  related.value = "2 - Literature/Other.md";
  why.value = "This is an example.";
  await click("Save connection", first());
  assert.ok(
    file(quote).md.includes(
      "## Connections\n\n- see:: [[2 - Literature/Other]] because This is an example.",
    ),
  );
  await view.draw();
  await click("Next", view.contentEl);
  assert.equal(
    (await p.library()).data.events.get(target).length,
    2,
    notices.join(","),
  );
  for (const count of [2, 1]) {
    await view.draw();
    await click("Workday · " + count, view.contentEl);
    await click("Review suggestion", first());
    await click("Approve and create note", first());
  }
  const data = (await p.library()).data;
  assert.equal(data.inbox.length, 0);
  assert.equal(data.approved.size, 2);
  const search = view.contentEl.querySelector("input[data-pacer-section]");
  search.focus();
  search.value = "Example";
  search.setSelectionRange(2, 4);
  search.oninput();
  await refreshDuringReview();
  const restoredSearch = view.contentEl.querySelector(
    "input[data-pacer-section]",
  );
  assert.equal(restoredSearch.value, "Example");
  assert.equal(restoredSearch, doc.activeElement);
  assert.equal(restoredSearch.selectionStart, 2);
  assert.equal(restoredSearch.selectionEnd, 4);
  put(
    meeting,
    file(meeting).md.replace(
      "## Discussion",
      "## Discussion\nTemporary suggestion.",
    ),
  );
  p.catalog.invalidate(meeting);
  await view.draw();
  await click("Workday · 1", view.contentEl);
  const filter = first().querySelector("input");
  await click("Dismiss", first());
  for (const query of ["Temporary", ""]) {
    filter.value = query;
    filter.oninput();
    assert.doesNotMatch(first().textContent, /Temporary suggestion/);
  }
  first().remove();
  assert.equal((await p.library()).data.inbox.length, 0);
  put(meeting, initial.get(meeting));
  p.catalog.invalidate(meeting);
  const count = files.size;
  commands["send-work"].editorCallback(
    { getSelection: () => "Keep identifiers stable." },
    { file: file(meeting) },
  );
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(files.size, count);
  assert.equal(first(), null);
  assert.equal(opened.length, 3);
  await p.start([data.words[0]]);
  await view.draw();
  assert.ok(!view.contentEl.textContent.includes("Savings account"));
  await click("Reveal answer", view.contentEl);
  assert.match(view.contentEl.textContent, /Savings account/);
  await refreshDuringReview();
  assert.match(view.contentEl.textContent, /Savings account/);
  assert.match(view.contentEl.textContent, /Good/);
  entry.sources[0].cleared = true;
  seedWord();
  p.catalog.invalidate(words);
  await click("Good", view.contentEl);
  assert.ok(p.session);
  await view.draw(true);
  assert.ok(!view.contentEl.textContent.includes("Savings account"));
  await click("Reveal answer", view.contentEl);
  assert.ok(!view.contentEl.textContent.includes("Savings account"));
  await click("Good", view.contentEl);
  assert.equal((await p.library()).data.words[0].card.round, "1");
  assert.equal((await p.library()).data.words[1].card.round, "0");
  await p.start([(await p.library()).deck[0]]);
  await view.draw();
  await click("Reveal answer", view.contentEl);
  await click("Easy", view.contentEl);
  assert.equal((await p.library()).deck[0].card.round, "1");
  assert.equal(network, 0);
  for (const key of [logs, legacy, collection, meeting, log2])
    assert.equal(file(key).md, initial.get(key));
  const rollback = fs.existsSync("dist/baseline/pacer/main.js");
  if (rollback) {
    const saved = file(log2).md;
    const old = load("baseline/pacer/main.js");
    await old.onload();
    await assert.rejects(old.store.history(), SyntaxError);
    put(log2, saved.split("- {broken}")[0]);
    assert.equal((await old.store.history()).length, 4);
    assert.ok((await old.store.read(legacy)).includes("personal reflection"));
    put(log2, saved);
  }
  const restored = load("pacer/main.js");
  await restored.onload();
  assert.equal((await restored.library()).data.events.get(target).length, 2);
  console.log({
    passed: true,
    files: files.size,
    network,
    notices,
    oldLogsReadable: rollback ? "yes" : "baseline unavailable",
  });
})().catch((e) => {
  console.error(e, notices);
  process.exitCode = 1;
});
