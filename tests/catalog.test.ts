import test from "node:test";
import assert from "node:assert/strict";
import { Catalog } from "../src/catalog";
import { plan } from "../src/plan";
import { settings, type EventRow } from "../src/core";
import type { Store } from "../src/store";
import { workMarkdown } from "../src/workday";
import { guarded } from "../src/writing";
import type Pacer from "../src/main";
import { signature } from "../src/guides";

function vault() {
  type Note = {
    path: string;
    basename: string;
    stat: { mtime: number; size: number };
    fm: Record<string, unknown>;
    md: string;
  };
  const files = new Map<string, Note>(),
    local = new Map<string, unknown>();
  const reads: string[] = [],
    logs: EventRow[] = [];
  const codec = { parse: JSON.parse, print: JSON.stringify };
  const store = {
    codec,
    problems: new Set(),
    invalidate() {},
    app: {
      metadataCache: { getFileCache: (f: Note) => ({ frontmatter: f.fm }) },
      loadLocalStorage: (key: string) => local.get(key),
      saveLocalStorage: (k: string, v: unknown) => local.set(k, v),
    },
    vault: { getMarkdownFiles: () => [...files.values()] },
    read: async (path: string) => {
      reads.push(path);
      return files.get(path)?.md ?? "";
    },
    describe: (f: Note) => ({
      id: f.path,
      path: f.path,
      title: f.basename,
      stage: 1,
      tags: f.fm.tags ?? [],
      text: "",
    }),
    history: async () => logs,
  } as unknown as Store;
  const index = new Catalog(store);
  function add(path: string, fm: Record<string, unknown>, body: string) {
    const md = "---\n" + JSON.stringify(fm) + "\n---\n" + body;
    files.set(path, {
      path,
      basename: path.slice(0, -3),
      stat: { mtime: (files.get(path)?.stat.mtime ?? 0) + 1, size: md.length },
      fm,
      md,
    });
    index.invalidate(path);
  }
  return { index, logs, add, files, store, reads };
}
const c = settings({ weights: [11, 12, 13, 14, 0, 0] });
const props = {
  bo_kind: "collection",
  bo_key: "collection:7",
  bo_id: 7,
  bo_account: "https://example.org#2",
  bo_source: "book:7",
};
const block = (id: number) =>
  "<!-- bo-live-" + id + " -->\n> Example\n\n^bo-" + id + "\n<!-- bo-end -->\n";
test("incremental index tracks highlight to quote and back without whole-file duplicates", async () => {
  const { add, index, files, logs, reads } = vault();
  assert.deepEqual(c.weights, [11, 12, 13, 14, 0, 0, 15]);
  add("col.md", { ...props, bo_active: [1] }, block(1));
  add("dash.md", { bo_kind: "dashboard" }, "");
  add("redirect.md", { bo_kind: "vocabulary-redirect" }, "");
  const initial = await index.get(c);
  assert.equal(initial.notes.length, 1);
  const id = initial.notes[0].id;
  for (const at of [1, 2])
    logs.push({ id: "e" + at, target: id, action: "Next", at });
  const quote = {
    ...props,
    bo_kind: "quote",
    bo_key: "quote:1",
    bo_annotation: 1,
  };
  const body =
    "> [!QUOTE]\n> Example\n\n## Interpretation\n\nMy insight\n\n## Connections";
  reads.length = 0;
  add("new.md", quote, body);
  const next = await index.get(c);
  assert.equal(next.notes.length, 1);
  assert.equal(next.notes[0].text, "My insight");
  assert.equal(next.events.get(id)?.length, 2);
  assert.deepEqual(reads, ["new.md"]);
  files.delete("new.md");
  index.invalidate("new.md");
  add("moved.md", quote, body);
  add("col.md", { ...props, bo_active: [] }, "");
  const archived = await index.get(c);
  assert.equal(archived.byId.get(id)?.path, "moved.md");
  assert.match(archived.byId.get(id)!.notice!, /archived/);
  add("col.md", { ...props, bo_active: [1] }, block(1));
  files.delete("moved.md");
  index.invalidate("moved.md");
  assert.equal((await index.get(c)).byId.get(id)?.path, "col.md");
  add("col.md", { ...props, bo_active: [2] }, block(1));
  assert.equal((await index.get(c)).errors.length, 1);
});
test("confirmed removal survives a stale export and a plugin restart", async () => {
  const { add, index, store } = vault();
  const save = (revision: number, status: string, word = "first") =>
    add(
      "word.md",
      {
        bo_kind: "vocabulary",
        bo_account: props.bo_account,
        bo_entries: [
          JSON.stringify({
            status,
            revision,
            word: "bank",
            id: word,
            defined: true,
            sources: [],
          }),
        ],
      },
      "<!-- orbit:definition-" +
        word +
        " -->example<!-- /orbit:definition-" +
        word +
        " -->",
    );
  save(1, "active");
  assert.equal((await index.get(c)).words.length, 1);
  save(2, "archived");
  assert.equal((await index.get(c)).words.length, 0);
  save(3, "active");
  assert.equal((await index.get(c)).words.length, 1);
  save(4, "removed");
  assert.equal((await index.get(c)).words.length, 0);
  save(1, "active");
  assert.equal((await new Catalog(store).get(c)).words.length, 0);
  save(1, "active", "second");
  assert.equal((await index.get(c)).words.length, 1);
});
test("approval, repeated discovery, dismissal, changed or missing sources and restored links", async () => {
  const { add, index, files, store } = vault();
  const fm = { meeting_id: "abc", workday_version: 1 };
  const body =
    "## Decisions\n- Use retries.\n- Measure failures.\n- Add context.";
  add("meeting.md", fm, body);
  const first = await index.get(c);
  assert.equal(first.notes.length, 0);
  assert.equal(first.inbox.length, 3);
  for (const [n, row] of first.inbox.slice(0, 2).entries()) {
    const md = workMarkdown(store.codec, row, String(n), "Decision");
    const [, header, content] = md.split(/---\n/);
    add("insight" + n + ".md", JSON.parse(header), content);
  }
  add(
    "8 - Pacer/Mappings/device.md",
    {},
    "- " +
      JSON.stringify({
        v: 1,
        id: "d",
        from: "suggestion:" + first.inbox[2].excerpt,
        to: "dismiss",
        replaces: [],
      }),
  );
  assert.equal((await index.get(c)).inbox.length, 0);
  assert.equal((await index.get(c)).notes.length, 2);
  assert.ok(files.get("meeting.md")!.md.endsWith(body));
  files.delete("meeting.md");
  index.invalidate("meeting.md");
  add("renamed.md", fm, body.replace("retries", "backoff"));
  const revised = await index.get(c);
  assert.equal(revised.byId.get("work:0")?.insight?.path, "renamed.md");
  assert.match(revised.byId.get("work:0")!.notice!, /changed/);
  assert.equal(revised.byId.get("work:1")?.notice, undefined);
  files.delete("renamed.md");
  index.invalidate("renamed.md");
  assert.match((await index.get(c)).byId.get("work:0")!.notice!, /unavailable/);
});
test("stale edit fails inside the atomic vault callback and preserves the draft", async () => {
  const raw = "Saved",
    item = {
      id: "a",
      title: "",
      tags: [],
      text: "",
      path: "a.md",
      stage: 1,
      revision: await signature(raw),
    };
  const p = {
    session: { draft: "Mine" },
    store: { file: () => ({ path: item.path }) },
    app: {
      vault: {
        read: async () => raw,
        process: async (_: unknown, fn: (md: string) => string) =>
          fn("Concurrent edit"),
      },
    },
  } as unknown as Pacer;
  await assert.rejects(
    guarded(p, item, () => "New"),
    /changed during save/,
  );
  assert.equal(p.session!.draft, "Mine");
});
test("cancel, resume and update a single file in a synthetic library", async () => {
  const { index, reads, logs, add } = vault();
  const scale = process.env.PACER_SCALE === "1",
    count = scale ? 25000 : 350,
    size = scale ? 5000 : 100;
  for (let n = 0; n < count; n++) {
    add("2 - Literature/Note " + n + ".md", {}, "Note");
    if (n % 2 === 0)
      logs.push({
        target: "2 - Literature/Note " + n + ".md",
        action: "Next",
        at: 10,
        id: (n % 4 === 0 ? "phone" : "desktop") + n,
      });
  }
  const ids = Array.from({ length: size }, (_, n) => n + 1);
  add("Highlights.md", { ...props, bo_active: ids }, ids.map(block).join(""));
  const scan = index.get(c);
  index.cancel();
  await assert.rejects(scan, /cancelled/);
  const t = performance.now();
  const data = await index.get(c);
  const t1 = performance.now();
  const queue = plan(
    data.notes,
    [],
    data.history,
    c,
    Date.now(),
    data.words,
    data.events,
  ).queue;
  const t2 = performance.now();
  assert.equal(data.notes.length, count + size);
  assert.ok(queue.length);
  reads.length = 0;
  add(
    "Highlights.md",
    { ...props, bo_active: ids },
    ids.map(block).join("").replace("Example", "Changed"),
  );
  await index.get(c);
  assert.deepEqual(reads, ["Highlights.md"]);
  if (scale)
    console.log({
      notes: count,
      passages: size,
      events: logs.length,
      scanMs: Math.round(t1 - t),
      sessionMs: Math.round(t2 - t1),
      refreshMs: Math.round(performance.now() - t2),
      peakRssKiB: process.resourceUsage().maxRSS,
      reread: reads.length,
    });
});
