import { test } from "node:test";
import assert from "node:assert/strict";
import { guides, official, upgrade } from "../src/guides";
test("handbook preserves annotations, skips local edits and is idempotent", async () => {
  for (let i = 0; i < guides.length; i++) {
    const source = official(i);
    const original = (await upgrade("", source)).proposed + "[[Personal]]";
    const revised = await upgrade(original, source + " revised");

    assert.equal(revised.conflict, false);
    assert.ok(revised.proposed.endsWith("[[Personal]]"));
    assert.equal((await upgrade(original, source)).proposed, original);
    assert.equal(
      (await upgrade(original.replace("# ", "# My "), source)).conflict,
      true,
    );
    assert.equal((await upgrade("other note", source)).canReplace, false);
  }
});

test("frontmatter added by other plugins survives a handbook update", async () => {
  const original = (await upgrade("", official(0))).proposed;
  const prefix = "---\nupdated: 2026-12-20\n---\n";

  const next = await upgrade(prefix + original, official(1));

  assert.equal(next.conflict, false);
  assert.ok(next.proposed.startsWith(prefix));
});
