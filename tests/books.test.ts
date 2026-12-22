import { test } from "node:test";
import assert from "node:assert/strict";
import { annotationMatches, reconcile, connectionCount } from "../src/books";
const book = {
  id: "book:1",
  book: "1",
  title: "A",
  path: "a.md",
  stage: 1,
  tags: [],
  text: "",
};
const chunk = (s: string) =>
  "\n---\n\n> " +
  s +
  "\n\n[Open in reader](https://example.org/read/1?page=1)\n";
test("passages on one page stay distinct and uncertainty preserves records", async () => {
  const source = chunk("Alpha") + chunk("Beta");
  const { items } = await reconcile(book, source + chunk("Beta"), "");
  assert.equal(items.length, 2);
  assert.notEqual(items[0].id, items[1].id);
  const saved = items
    .map(
      (i) =>
        "## Highlight ^" +
        i.passage +
        "\n> " +
        i.text +
        "\nType: PACER/Evidence\nReader: " +
        i.url,
    )
    .join("\n");

  const next = await reconcile(
    book,
    chunk("Beta") + chunk("Something else"),
    saved,
  );

  assert.equal(next.items[0].kind, "Evidence");
  assert.equal(next.items[1].kind, undefined);
  assert.equal(next.missing[0].text, "Alpha");
});
test("reasons outweigh mentions and source metadata is ignored", () => {
  assert.equal(
    connectionCount("![[img]]\n# Back Matter\n- based_on:: [[Ref]]"),
    0,
  );
  assert.equal(connectionCount("See [[Idea]]"), 1);
  assert.equal(connectionCount("- see:: [[Idea]] because it helps"), 2);
});

test("only match server annotations by book and normalized text", () => {
  const rows = [
    { id: 1, bookId: 1, text: " A\nB" },
    { id: 2, bookId: 2, text: "A B" },
  ];

  assert.equal(annotationMatches("1", "A B", rows)[0].id, 1);
  assert.equal(annotationMatches("3", "A B", rows).length, 0);
});
