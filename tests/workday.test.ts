import test from "node:test";
import assert from "node:assert/strict";
import { settings, permitted } from "../src/core";
import {
  candidate,
  discover,
  selection,
  workSource,
  workMarkdown,
  workNote,
  destination,
} from "../src/workday";
import { split } from "../src/literature";
const source = workSource("4 - Project/Roobet/Meetings/One.md", {
  workday_version: 1,
  meeting_id: "one",
})!;
const text = [
  "## Discussion",
  "A lesson in",
  "two lines.",
  "",
  "- [ ] Contact client",
  "- [x] Done",
  "![[Attachment]]",
  "<!-- workday:calendar -->",
  "Secret invitation",
  "<!-- /workday:calendar -->",
  "## Decisions",
  "- Retry safely. ^id-1",
  "- Stop after three failures.",
  "### Nested",
  "No",
  "## Action items",
  "No",
  "## DoodleNote",
  "<!-- workday:review -->",
  "- **Decision** · Keep the original ID. <!-- wd-012345 -->",
  "- **Summary** · Never import. <!-- wd-abc -->",
  "<!-- /workday:review -->",
  "## Other",
  "Manual selection",
  "## Discussion",
  "~~~dataview",
  "list from something",
  "~~~",
  "---",
  "# Back Matter",
  "## Decisions",
  "No",
].join("\n");
const codec = { parse: JSON.parse, print: JSON.stringify };
test("only configured paragraphs, bullets and approved DoodleNote decisions become suggestions", async () => {
  const c = settings();
  const rows = await discover(source, text, c);
  assert.deepEqual(
    rows.map((r) => r.text),
    [
      "A lesson in two lines.",
      "Retry safely.",
      "Stop after three failures.",
      "Keep the original ID.",
    ],
  );
  const r = rows[1];
  assert.equal(
    destination(source.path, r.section, r.anchor),
    "4 - Project/Roobet/Meetings/One#^id-1",
  );
  assert.equal(
    (await selection(source, text, "Retry safely.", rows)).excerpt,
    r.excerpt,
  );
  assert.equal(
    (await discover({ ...source, path: "renamed.md" }, text, c))[1].excerpt,
    r.excerpt,
  );
  assert.notEqual(r.excerpt, rows[2].excerpt);
  assert.equal(
    (await selection(source, text, "Manual selection", rows)).section,
    "Other",
  );
  c.discovery.meeting = "Decisions";
  assert.equal((await discover(source, text, c)).length, 2);
  c.discovery.meeting = "";
  assert.equal((await discover(source, text, c)).length, 0);
});
test("daily sections are independent from whole-note eligibility, respect exclusions and stop before generated reading details", async () => {
  const c = settings();
  const path = "3 - Permanent/Daily/2026-12-29.md";
  const day = workSource(path, {
    workday_version: 1,
    daily_date: "2026-12-29",
  })!;
  const body =
    "### Notes\nInsight\n#### Scanned Notes:\nNo\n### Reading\n<!-- workday-reading 2026-12-29 abc -->\n### Notes\nHidden\n<!-- /workday-reading -->\n";
  assert.deepEqual(
    (await discover(day, body, c)).map((r) => r.text),
    ["Insight"],
  );
  assert.equal(permitted(path, [], c), true);
  assert.equal(permitted(path, ["private"], { ...c, block: "private" }), false);
  assert.equal(
    permitted(path, [], { ...c, overrides: { [path]: false } }),
    false,
  );
  const ticket = workSource("ticket.md", {
    tags: ["work", "jira", "task"],
    ticket_id: "A-1",
  })!;
  c.discovery.ticket = "Lessons";
  assert.deepEqual(
    (await discover(ticket, "## Notes\nNo\n## Lessons\nYes", c)).map(
      (r) => r.text,
    ),
    ["Yes"],
  );
  const sprint = workSource("Sprint.md", {
    tags: ["type/sprint-review"],
    closed_sprint: "Winter",
  })!;
  assert.equal((await discover(sprint, "## Retrospective\nOne", c)).length, 1);
});
test("approved excerpts are inert and replaceable independently of personal work", async () => {
  const r = await candidate(
    source,
    "Discussion",
    "[ ] test <% demo %> {{foo}} ![[a]] #work \x60= this.link\x60",
  );
  const saved = workMarkdown(codec, r, "id", "A lesson", "Evidence");
  const { fm, body } = split(saved, codec);
  assert.deepEqual(fm.tags, ["PACER/Evidence"]);
  assert.doesNotMatch(body, /<%|\{\{|!\[\[|#work|\x60=|\[ \]/);
  const item = await workNote(
    {
      path: "insight.md",
      title: "Insight",
      id: "x",
      text: "",
      tags: [],
      stage: 1,
    },
    fm,
    body,
    saved,
  );
  assert.equal(item.id, "work:id");
  const changed = await candidate(source, "Decisions", "Revised.");
  const updated = workMarkdown(
    codec,
    changed,
    "id",
    "Another",
    undefined,
    saved.replace("## Interpretation", "## Interpretation\nMy writing."),
  );
  assert.match(updated, /My writing\./);
  assert.match(updated, /> Revised\./);
  assert.equal(split(updated, codec).fm.pacer_excerpt, changed.excerpt);
  assert.throws(() =>
    workMarkdown(codec, changed, "other", "", undefined, saved),
  );
});
