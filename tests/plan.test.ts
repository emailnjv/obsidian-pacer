import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../src/plan";
import { defaults as c } from "../src/core";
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
