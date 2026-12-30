import { mkdir, writeFile, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
const dir = resolve(".test-vault/PacerLab");

async function add(name, value) {
  const file = resolve(dir, name);
  await mkdir(dirname(file), { recursive: true });

  try {
    await writeFile(file, value, { flag: "wx" });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
}

if (!existsSync(resolve(dir, ".obsidian/plugins/pacer/manifest.json"))) {
  await add(
    "2 - Literature/Practice.md",
    "---\ntags: [PACER/Conceptual]\n---\nExplain how retrieval supports learning.\n",
  );
  await add("3 - Permanent/Daily/Example.md", "Excluded by default");
  await add(
    "1 - Fleeting/Experiment.md",
    "Try explaining a new idea from memory.",
  );
  await add(
    "2 - Literature/Example Book.md",
    "---\nbookorbit_book_id: 45\nbookorbit_url: https://example.org/annotations?bookId=45\n---\n# Example\n\n---\n\n> First idea.\n\n*Page 3 · [Open in reader](https://example.org/read/45/1?format=pdf&page=3)*\n\n---\n\n> Second idea.\n\n*Page 3 · [Open in reader](https://example.org/read/45/1?format=pdf&page=3)*\n",
  );
  await add(
    "6 - Templates/3_Note Template.md",
    "---\ntags: [type/note]\nlead: empty\n---\n# {{Title}}\n**Details**\n- \n# Back Matter\n- based_on::\n- see::\n- question::\n",
  );
  await add(".obsidian/community-plugins.json", '["pacer"]');
}
const account = "https://example.org#lab";
const labCollection = "2 - Literature/Sources/Book/highlights/Review Lab";
const labQuote = "2 - Literature/Quotes/Remembering";
const labId = "00000000-0000-4000-8000-00000000000";
const sample = (fm, body) =>
  "---\n" +
  Object.entries(fm)
    .map(([key, value]) => key + ": " + JSON.stringify(value))
    .join("\n") +
  "\n---\n" +
  body +
  "\n";
const book = { bo_account: account, bo_id: 7 };
const snippet = "A question makes a gap in memory visible.";
const block = (id, text) =>
  "<!-- bo-live-" +
  id +
  " -->\n> " +
  text +
  "\n\n^bo-" +
  id +
  "\n\n```bo-action\n" +
  JSON.stringify({ id }) +
  "\n```\n<!-- bo-end -->";
await add(
  labCollection + ".md",
  sample(
    {
      ...book,
      bo_kind: "collection",
      bo_key: "collection:7",
      bo_source: "article:7",
      bo_active: [50, 51],
      bookorbit_book_id: 7,
      title: "Review lab",
    },
    "# Review lab\n\n" +
      block(50, snippet) +
      "\n\n---\n\n" +
      block(51, "An example helps you check an explanation."),
  ),
);
await add(
  labQuote + ".md",
  sample(
    {
      ...book,
      bo_kind: "quote",
      bo_key: "quote:50",
      bo_annotation: 50,
      tags: ["type/quote/highlight"],
    },
    "# Remembering\n\n> [!QUOTE]\n> " +
      snippet +
      "\n\n[[" +
      labCollection +
      "#^bo-50|Original highlight]]\n\n## Interpretation\n\nTry answering before opening the source.\n\n## Connections\n",
  ),
);
await add(
  "8 - Pacer/Books/7 - Learning.md",
  "Source: [[" +
    labCollection +
    "]]\n\n## Highlight ^sample50\n> " +
    snippet +
    "\nReader: \nType: PACER/Conceptual\n\nMy earlier reflection.\n",
);
await add(
  "8 - Pacer/Reviews/sample/2026-01.md",
  '- {"id":"lab-1","target":"highlight:sample50","action":"Next","at":1767300000000}\n',
);
await add(
  "4 - Project/Roobet/Meetings/Practice meeting.md",
  sample(
    { workday_version: 1, meeting_id: "demo", tags: ["type/meeting", "work"] },
    "# Practice meeting\n\n## Discussion\n\nShould we keep examples in our notes?\n\n## Decisions\n\n- Capture the reasoning behind each decision. ^example\n- Keep one idea per note.\n\n## Action items\n\n- [ ] Send the agenda.\n\n## DoodleNote\n\n<!-- workday:review -->\n- **Decision** · Keep the original source link. <!-- wd-0123456789abcdef01234567 -->\n<!-- /workday:review -->",
  ),
);
const definitions = [
  "An institution that accepts deposits.",
  "Land beside a river.",
  "",
];
const entries = definitions.map((value, n) =>
  JSON.stringify({
    id: labId + n,
    word: "bank",
    language: "en",
    status: "active",
    revision: 1,
    defined: !!value,
    sources: [],
  }),
);
await add(
  "2 - Literature/Sources/Vocabulary/Bank.md",
  sample(
    {
      bo_kind: "vocabulary",
      bo_account: account,
      bo_key: "vocabulary:bank",
      bo_entries: entries,
    },
    definitions
      .map(
        (value, n) =>
          "<!-- orbit:definition-" +
          labId +
          n +
          " -->\n" +
          (value || "_No definition yet._") +
          "\n<!-- /orbit:definition-" +
          labId +
          n +
          " -->",
      )
      .join("\n\n"),
  ),
);
await cp("dist/pacer", resolve(dir, ".obsidian/plugins/pacer"), {
  recursive: true,
});
