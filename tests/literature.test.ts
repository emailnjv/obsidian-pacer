import test from "node:test";
import assert from "node:assert/strict";
import {
  collection,
  quoteNote,
  editNote,
  joinReading,
  split,
  vocabulary,
  heading,
} from "../src/literature";
import { migration, decisionRows, type Decision } from "../src/migration";
import { day, defaults, due, type Item, type EventRow } from "../src/core";
import { schedule } from "../src/cards";

const codec = { print: JSON.stringify, parse: JSON.parse };
const base: Item = {
  id: "book:7",
  book: "7",
  title: "Highlights",
  tags: [],
  path: "Reading.md",
  stage: 1,
  text: "",
};
const fm = {
  bo_id: 7,
  bo_account: "https://read.example#1",
  bo_key: "collection:7",
  bo_source: "article:7",
  bo_active: [50, 51],
};
function passage(n: number, archive = false) {
  return (
    "<!-- bo-" +
    (archive ? "archive" : "live") +
    "-" +
    n +
    " -->\n> Same &#91;example&#93;\n\n^bo-" +
    n +
    "\n\n<!-- bo-end -->\n"
  );
}
const raw = passage(50) + passage(51) + passage(52, true);
const properties = {
  bo_kind: "quote",
  bo_id: 7,
  bo_annotation: 50,
  bo_key: "quote:50",
  bo_account: fm.bo_account,
  information_type: "Evidence",
  tags: ["type/quote/highlight", "PACER/Evidence"],
  Page: 9,
};
const body =
  "# My example\n> [!QUOTE]\n> Same &#91;example&#93;\n\n## Interpretation\n\nAlready written.\n\n## Connections\n\n---\n# Back Matter\n- see::\n";
const md = "---\n" + JSON.stringify(properties) + "\n---\n" + body;
async function quote() {
  return quoteNote({ ...base, path: "A.md" }, properties, body, md);
}
test("same passage text in two accounts, distinct annotations, no reader links and archive", async () => {
  const live = collection(base, fm, raw);
  const second = collection(
    base,
    { ...fm, bo_account: "https://read.example#2" },
    raw,
  );
  assert.equal(new Set([...live, ...second].map((i) => i.id)).size, 4);
  assert.equal(live[0].text, "Same [example]");
  assert.equal(live[0].reading?.medium, "article");
  assert.throws(() => collection(base, fm, raw.replace("^bo-50", "^bo-51")));
  assert.throws(() => collection(base, fm, raw + passage(51)));
  assert.throws(() => collection(base, { ...fm, bo_active: [] }, raw));
  const note = await quote();
  const joined = joinReading(live[0], note);
  assert.equal(joined.id, live[0].id);
  assert.equal(joined.notice, undefined);
  assert.equal(joined.text, "Already written.");
  assert.equal(joined.reading?.collection, "Reading.md");
  assert.match(joinReading(undefined, note).notice!, /archived/);
  const changed = collection(base, fm, raw.replace("Same", "Other"))[0];
  assert.equal(changed.id, joined.id);
  assert.match(
    joinReading(changed, note).notice!,
    /differs from the current highlight/,
  );
  assert.equal(joinReading(changed, undefined).text, "Other [example]");
  const h = [
    { target: live[0].id, id: "x", action: "Next", at: 0, interval: day * 7 },
  ];
  assert.equal(due(joined, h, defaults, day * 8), true);
});
test("confirmed classification changes both fields, section edits keep attribution, old writing and footer", async () => {
  const q = await quote();
  const classified = editNote(q, md, codec, { kind: "Reference" });
  const fields = split(classified, codec).fm;
  assert.deepEqual(fields.tags, ["type/quote/highlight", "PACER/Reference"]);
  assert.equal(fields.information_type, "Reference");
  assert.equal(fields.Page, 9);
  const reflect = {
    section: "Interpretation" as const,
    text: "Remember <% secret %>",
  };
  const next = editNote(q, classified, codec, reflect);
  assert.equal(editNote(q, next, codec, reflect), next);
  const connected = editNote(q, next, codec, {
    section: "Connections",
    text: "- see:: [[Other]] because it applies.",
  });
  assert.ok(connected.includes("> Same &#91;example&#93;"));
  assert.equal(
    heading(connected, "Interpretation")!.text,
    "Already written.\n\nRemember &lt;% secret %&gt;",
  );
  assert.equal(
    heading(connected, "Connections")!.text,
    "- see:: [[Other]] because it applies.",
  );
  assert.ok(connected.endsWith("---\n# Back Matter\n- see::\n"));
  assert.throws(() =>
    editNote(q, md.replace("Interpretation", "Personal"), codec, reflect),
  );
  assert.throws(() =>
    editNote(q, md + "\n## Interpretation\n", codec, reflect),
  );
  assert.throws(() => editNote(q, md.replace("#1", "#3"), codec, reflect));
});
test("migration only suggests a unique passage inside a linked collection, keeps both histories and snoozes", async () => {
  const [a, b] = collection(base, fm, raw);
  const joined = joinReading(a, await quote());
  const older = {
    from: "highlight:z",
    book: "7",
    path: "Learning.md",
    collection: base.path,
    text: a.text,
    kind: "Analogous" as const,
  };
  const logs: EventRow[] = [
    { id: "1", target: older.from, at: 1, until: day * 30, action: "Snooze" },
    { id: "2", target: joined.path, at: 2, action: "Next" },
  ];
  const preview = migration([joined, b], [older], logs, []);
  assert.equal(preview.pending.length, 2);
  assert.equal(preview.pending[0].suggested, undefined);
  assert.equal(
    migration([joined], [{ ...older, collection: undefined }], [], [])
      .pending[0].suggested,
    undefined,
  );
  const unique = migration([joined], [older], logs, []);
  assert.equal(unique.pending[0].suggested?.id, a.id);
  const choices: Decision[] = unique.pending.map((r, n) => ({
    v: 1,
    id: String(n),
    from: r.from,
    to: a.id,
    replaces: [],
  }));
  assert.equal(
    migration([joined], [older], logs, choices.slice(0, 1)).pending.length,
    1,
  );
  const done = migration([joined], [older], [logs[1], ...logs], choices);
  assert.equal(done.pending.length, 0);
  assert.deepEqual(joined.reading?.conflicts, ["Evidence", "Analogous"]);
  assert.equal(done.history.length, 2);
  assert.equal(due(joined, done.history, defaults, day * 20), false);
  assert.deepEqual(
    done.history,
    migration([joined], [older], logs, choices).history,
  );
  assert.equal(logs[0].target, older.from);
  const conflicting = { ...choices[0], id: "new", to: b.id };
  const mixed = [...choices, conflicting];
  const conflict = migration([joined, b], [older], logs, mixed);
  assert.equal(conflict.aliases.has(older.from), false);
  assert.equal(conflict.pending[0].conflict, true);
  const resolved = [
    ...mixed,
    { ...choices[0], id: "resolved", replaces: conflict.pending[0].replaces },
  ];
  assert.equal(
    migration([joined, b], [older], logs, resolved.reverse()).aliases.get(
      older.from,
    ),
    joined.id,
  );
  assert.throws(() => decisionRows('- {"v":2}'));
});
test("meaning identity survives regrouping and definition edits, ignores cleared or unavailable context", async () => {
  const entry = {
    word: "bank",
    language: "en",
    revision: 1,
    defined: true,
    status: "active",
    id: "finance",
    sources: [
      {
        id: "s",
        present: true,
        hasContext: true,
        cleared: false,
        title: "Finance",
      },
    ],
  };
  const render = (k: string, v: string) =>
    "<!-- orbit:" + k + " -->\n" + v + "\n<!-- /orbit:" + k + " -->";
  const source =
    render("definition-finance", "A financial institution.\n\nDictionary") +
    render("passage-s", "> Savings") +
    render("definition-river", "An edge of a river.");
  const word = (entries: unknown[], content = source, path = "bank.md") =>
    vocabulary(
      { ...base, path },
      {
        bo_account: fm.bo_account,
        bo_entries: entries.map((e) => JSON.stringify(e)),
      },
      content,
    );
  const [a, b] = await word([entry, { ...entry, id: "river", sources: [] }]);
  assert.equal(a.item.card!.a, "A financial institution.\n\nDictionary");
  assert.deepEqual(a.item.word!.context, ["Savings"]);
  const event = {
    target: a.item.id,
    id: "e",
    grade: 4 as const,
    round: "0",
    action: "Easy",
    at: 100,
  };
  const edit = {
    ...entry,
    language: "de",
    revision: 2,
    sources: [{ ...entry.sources[0], cleared: true }],
  };
  const [changed] = await word(
    [edit],
    source.replace("institution", "business"),
    "other.md",
  );
  assert.equal(a.item.id, changed.item.id);
  assert.notEqual(a.item.revision, changed.item.revision);
  assert.deepEqual(changed.item.word?.context, []);
  assert.equal(
    schedule(a.item.id, [event]).due,
    schedule(changed.item.id, [event]).due,
  );
  assert.equal(schedule(b.item.id, [event]).round, "0");
  assert.equal(
    (await word([{ ...entry, defined: false }]))[0].state,
    "missing",
  );
  assert.equal(
    (await word([{ ...entry, statusRevision: 2 }]))[0].state,
    "waiting",
  );
  assert.equal(
    (await word([{ ...entry, status: "archived" }]))[0].item.card,
    undefined,
  );
  assert.equal(
    (await word([{ ...entry, status: "removed" }]))[0].item.card,
    undefined,
  );
});
