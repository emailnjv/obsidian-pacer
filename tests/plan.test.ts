import test from "node:test";
import assert from "node:assert/strict";
import { activityLabel, modes, plan } from "../src/plan";
import { defaults as c } from "../src/core";
test("dashboard labels preserve saved session modes and activity order", () => {
  assert.deepEqual(
    modes.map((mode) => [mode, activityLabel(mode)]),
    [
      ["Recall", "Flashcards"],
      ["Rediscover", "Rediscover"],
      ["Practice", "Practice by type"],
      ["Connect", "Connect"],
      ["Develop", "Develop ideas"],
      ["Classify", "Classify"],
      ["Vocabulary", "Vocabulary"],
    ],
  );
});

test("a backlog leaves time for other activities without duplicate sources", () => {
  const notes = Array.from({ length: 20 }, (_, n) => ({
    id: String(n),
    path: "a",
    title: "Idea",
    stage: n % 3,
    kind: "Evidence" as const,
    tags: [],
    text: "",
  }));
  const cards = Array.from({ length: 85 }, (_, n) => ({
    ...notes[0],
    id: "card" + n,
    card: { a: "", q: "", file: "", round: "0", due: 0 },
  }));

  const { queue } = plan(notes, cards, [], c, Date.now());

  assert.ok(queue.some((i) => i.mode === "Develop"));
  assert.ok(queue.some((i) => i.mode === "Recall"));
  assert.ok(queue.some((i) => i.mode === "Practice"));
  assert.equal(new Set(queue.map((i) => i.id)).size, queue.length);
  assert.ok(queue.length < 85);
});

test("one weak card promotes only its own passage and respects snooze", () => {
  const now = 10 * 86400000;
  const notes = ["one", "two"].map((passage) => ({
    id: passage,
    path: "Book.md",
    passage,
    text: "",
    title: "",
    tags: [],
    stage: 1,
  }));
  const history = notes.map((note) => ({
    target: note.id,
    action: "Next",
    at: now - 4 * 86400000,
    id: note.id + "-review",
  }));
  const deck = [
    {
      ...notes[0],
      id: "card",
      card: { q: "", a: "", due: now + 1, round: "1", last: 1, file: "" },
    },
  ];

  const { queue } = plan(notes, deck, history, c, now);

  assert.deepEqual(
    queue.map((i) => i.id),
    ["one"],
  );
  assert.equal(
    plan(
      notes,
      deck,
      [
        ...history,
        { id: "s", target: "one", action: "Snooze", until: now + 1, at: now },
      ],
      c,
      now,
    ).queue.length,
    0,
  );
});

test("scheduled practice gains time under pressure, includes fresh meanings and keeps zero shares disabled", () => {
  const base = { title: "Idea", path: "a.md", stage: 1, tags: [], text: "" };
  const batch = (n: number, prefix: string, due: number) =>
    Array.from({ length: n }, (_, i) => ({
      ...base,
      id: prefix + i,
      card: { q: "a", a: "b", round: due ? "1" : "0", due, file: "a.md" },
    }));
  const config = { ...c, weights: [20, 0, 0, 0, 0, 0, 15], minutes: 5 };
  const session = (n: number, minutes = 5) =>
    plan(
      [],
      batch(n, "scheduled", 1),
      [],
      { ...config, minutes },
      100,
      batch(100, "word", 0),
    ).queue;
  const early = session(4);
  const heavy = session(80);
  assert.ok(
    heavy.filter((i) => i.mode === "Recall").length >
      early.filter((i) => i.mode === "Recall").length,
  );
  for (const minutes of [1, 5, 20]) {
    const queue = session(80, minutes);
    assert.equal(queue.length, Math.floor((minutes * 60) / 25));
    assert.ok(queue.some((i) => i.mode === "Vocabulary"));
    assert.deepEqual(queue, session(80, minutes));
  }
  const empty = plan(
    [],
    batch(80, "card", 1),
    [],
    { ...c, weights: c.weights.map(() => 0) },
    100,
    batch(80, "word", 0),
  );
  assert.equal(empty.queue.length, 0);
  assert.equal(empty.pools[6].length, 80);
});
test("rotate recent books, articles and work even during a bulk import", () => {
  const base = {
    id: "a",
    path: "a.md",
    title: "Idea",
    stage: 1,
    tags: [],
    text: "",
    book: "one",
    reading: {
      account: "a",
      source: "one",
      collection: "a.md",
      annotation: 5,
      medium: "book" as const,
    },
  };
  const notes = Array.from({ length: 1000 }, (_, n) => ({
    ...base,
    id: String(n),
  }));
  const article = {
    ...base,
    id: "article",
    reading: {
      ...base.reading,
      collection: "b.md",
      medium: "article" as const,
    },
  };
  const insight = {
    ...base,
    id: "work",
    book: undefined,
    reading: undefined,
    insight: {
      source: "m",
      section: "Decisions",
      original: "",
      anchor: "",
      excerpt: "a",
    },
  };
  const { queue } = plan(
    [...notes, article, insight],
    [],
    [],
    { ...c, minutes: 5, weights: [0, 1, 0, 0, 0, 0, 0] },
    100,
  );
  assert.deepEqual(
    queue.slice(0, 3).map((i) => i.id),
    ["0", "article", "work"],
  );
  assert.equal(queue.length, 5);
});
