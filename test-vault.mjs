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
await cp("dist/pacer", resolve(dir, ".obsidian/plugins/pacer"), {
  recursive: true,
});
