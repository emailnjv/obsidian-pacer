import { test } from "node:test";
import assert from "node:assert/strict";
import { divider, guidePath, guides, official, upgrade } from "../src/guides";

test("guide updates keep existing paths, practice numbers and navigation", () => {
  const titles = [
    "Start Here",
    "Learning Foundations",
    "The PACER Method",
    "The Slip-Box Method",
    "Combining Both Methods",
    "Classifying Information",
    "Creating Permanent Notes",
    "Building Meaningful Connections",
    "Designing Effective Flashcards",
    "Spaced Repetition and FSRS",
    "Daily Learning Workflow",
    "Using AI Effectively",
    "Plugin Configuration",
    "Common Mistakes",
    "Practical Examples",
  ];
  assert.equal(guides.length, titles.length);
  for (const [n, title] of titles.entries()) {
    const stem = `5 - Structure/PACER Handbook/${String(n).padStart(2, "0")} - ${title}`;
    assert.equal(guidePath(n), stem + ".md");
    const guide = official(n);
    assert.ok(guide.includes("```pacer-practice\n" + n + "\n```"));
    assert.ok(!guide.includes(divider));
    if (n > 0) {
      assert.ok(official(0).includes(`[[${stem}|${title}]]`));
      assert.ok(
        guide.includes(
          "[[5 - Structure/PACER Handbook/00 - Start Here|Start Here]]",
        ),
      );
    }
  }
});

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

test("updating earlier guidance preserves frontmatter, annotations and edited text for comparison", async () => {
  const prefix = "---\nupdated: 2026-12-20\n---\n";
  const earlier =
    "# Start Here\n\n**Next** advances the review and clears your draft.";
  const notes = "\nMy example\n\n[[A personal note]]\n";
  const original = prefix + (await upgrade("", earlier)).proposed + notes;
  const next = await upgrade(original, official(0));
  assert.equal(next.conflict, false);
  assert.ok(next.proposed.startsWith(prefix));
  assert.ok(next.proposed.endsWith(official(0) + divider + notes));
  const edited = await upgrade(
    original.replace("**Next**", "My edit"),
    official(0),
  );
  assert.equal(edited.conflict, true);
  assert.equal(edited.canReplace, true);
  assert.equal(edited.current, earlier.replace("**Next**", "My edit"));
  assert.equal(edited.proposed, next.proposed);
});
