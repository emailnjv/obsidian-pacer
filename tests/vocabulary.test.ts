import { test } from "node:test";
import assert from "node:assert/strict";
import { settings, type Item, type EventRow } from "../src/core";
import { plan } from "../src/plan";
import { schedule } from "../src/cards";
import {
  enrollMigrated,
  matchesMeaning,
  scheduledMeaning,
  vocabularyDays,
} from "../src/vocabulary";
const account = "https://example.org#1";
const prefix = "word:" + encodeURIComponent(account) + ":";
function meaning(name: string): Item {
  return {
    id: prefix + name,
    title: name,
    path: name + ".md",
    stage: 1,
    text: "",
    tags: [],
    word: {
      term: "Bandwidth",
      classification: "domain",
      domains: [name],
      language: "English",
      hint: "",
      context: [],
    },
    card: { q: name, a: name, file: name + ".md", round: "0", due: 0 },
  };
}
test("practice all or one domain without changing saved review selection", () => {
  const tron = meaning("Tron"),
    network = meaning("Networking"),
    c = settings();
  c.vocabularyOverrides[network.id] = false;
  const all = [tron, network];
  assert.deepEqual(
    all.filter((i) => matchesMeaning(i, "Bandwidth", "")),
    all,
  );
  assert.deepEqual(
    all.filter((i) => matchesMeaning(i, "", "Tron")),
    [tron],
  );
  assert.deepEqual(
    plan([], [], [], c, Date.now(), all).queue.map((i) => i.id),
    [tron.id],
  );
  c.vocabularyDefaults.domain = false;
  assert.equal(scheduledMeaning(tron, c), false);
  tron.word!.migrated = true;
  assert.equal(scheduledMeaning(tron, c), true);
  c.vocabularyOverrides[tron.id] = false;
  assert.equal(scheduledMeaning(tron, c), false);
});
test("the scheduler and local day totals use the same graded rounds", () => {
  const row = {
    id: "a",
    target: prefix + "Tron",
    grade: 3,
    round: "0",
    at: Date.parse("2026-04-05T01:00:00Z"),
    action: "grade",
  } as EventRow;
  const rows = [
    row,
    row,
    { ...row, id: "b", grade: 1 },
    { ...row, id: "c", round: "1", at: row.at + 10000 },
    { ...row, id: "d", target: prefix + "Networking" },
    { ...row, id: "other", target: "other" },
  ] as EventRow[];
  assert.deepEqual(
    vocabularyDays(rows, account, "America/New_York").get("2026-04-04"),
    { practised: 2, attempts: 3 },
  );
  assert.equal(vocabularyDays(rows, "different", "UTC").size, 0);
  assert.deepEqual(
    schedule(row.target, rows),
    schedule(row.target, [rows[2], rows[3]]),
  );
  assert.equal(schedule(prefix + "Networking", rows).round, "1");
});

test("migration is applied once after approval, respects a later pause and can reset to the class default", () => {
  const item = meaning("Tron");
  item.word!.migrated = true;
  const config = settings();
  config.vocabularyDefaults.domain = false;
  assert.equal(enrollMigrated([{ ...item, card: undefined }], config), false);
  assert.equal(enrollMigrated([item], config), true);
  assert.equal(scheduledMeaning(item, config), true);
  config.vocabularyOverrides[item.id] = false;
  const restored = settings(JSON.parse(JSON.stringify(config)));
  assert.equal(enrollMigrated([item], restored), false);
  assert.equal(scheduledMeaning(item, restored), false);
  delete restored.vocabularyOverrides[item.id];
  assert.equal(scheduledMeaning(item, restored), false);
  restored.vocabularyDefaults.domain = true;
  assert.equal(scheduledMeaning(item, restored), true);
});
