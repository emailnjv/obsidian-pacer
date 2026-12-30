import test from "node:test";
import assert from "node:assert/strict";
import { schedule, block, parseCards, cloze } from "../src/cards";
test("offline ratings converge in either order, distinct rounds survive", () => {
  const a = {
    target: "x",
    action: "Easy",
    at: 1000,
    id: "a",
    round: "0",
    grade: 4 as const,
  };
  const b = { ...a, id: "b", at: 1500, grade: 1 as const };

  assert.deepEqual(schedule("x", [a, b]), schedule("x", [b]));
  assert.deepEqual(schedule("x", [b, b, a]), schedule("x", [b]));
  assert.equal(
    schedule("x", [a, b, { ...a, id: "c", at: 100000, round: "1" }]).round,
    "2",
  );
});
test("editable Markdown preserves identity", () => {
  const md =
    block("one", cloze("hot tea", "tea"), "tea") +
    block("two", "Which?", "Both");

  assert.deepEqual(
    parseCards(md.replace("hot", "warm")).map((c) => [c.id, c.q]),
    [
      ["one", "warm […]"],
      ["two", "Which?"],
    ],
  );
});
test("a cloze hides every exact match and explains missing fields", () => {
  assert.equal(cloze("Tea or tea or tea?", "tea"), "Tea or […] or […]?");
  assert.throws(() => cloze("Tea", "tea"), /exact words.*capitalization/);
  assert.throws(() => block("one", "Question", " "), /question and an answer/);
});
