import test from "node:test";
import assert from "node:assert/strict";
import {
  defaults as c,
  eligible,
  safe,
  day,
  due,
  prompt,
  kindOf,
  type Item,
} from "../src/core";
test("individual > excluded tag > included tag > most specific folder", () => {
  const path = "3 - Permanent/Daily/x.md";
  const rules = { ...c, block: "private", allow: "learn" };

  assert.equal(eligible(path, [], rules), false);
  assert.equal(eligible(path, ["learn"], rules), true);
  assert.equal(eligible(path, ["learn", "private/journal"], rules), false);
  assert.equal(
    eligible(path, ["private"], { ...rules, overrides: { [path]: true } }),
    true,
  );
  assert.equal(eligible("8 - Pacer/Reviews/log.md", ["learn"], rules), false);
  assert.equal(eligible("5 - Structure/PACER Handbook/x.md", [], rules), false);
});
test("combined prompts, snoozes and template safety", () => {
  const i: Item = {
    id: "a",
    path: "a.md",
    tags: [],
    stage: 1,
    title: "A",
    text: "",
    kind: kindOf(["PACER/Conceptual"]),
  };
  const h = [{ id: "1", at: 0, target: "a", action: "Snooze", until: day }];

  assert.match(prompt(i, c, 0), /source.*own words/);
  assert.equal(due(i, h, c, 1, 100), false);
  assert.equal(due(i, h, c, day), true);
  assert.ok(!safe("<% x %>").includes("<%"));
});

test("similarly named folders are distinct and only exact PACER types match", () => {
  assert.equal(eligible("3 - Permanent/Daily life/lesson.md", [], c), true);
  assert.equal(eligible("3 - Permanent old/example.md", [], c), false);
  assert.equal(kindOf(["PACER/Conceptuality"]), undefined);
});
