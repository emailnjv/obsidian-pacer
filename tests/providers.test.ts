import test from "node:test";
import assert from "node:assert/strict";
import {
  allowed,
  local,
  endpoints,
  payload,
  scopes,
  suggestedFlashcard,
} from "../src/providers";
const p = {
  name: "Ollama",
  endpoint: endpoints.Ollama,
  model: "demo",
  scope: 1,
  folders: "Secret",
  tags: "private",
  trust: "Automatic",
};
test("same-device defaults and hard exclusions", () => {
  assert.ok(local(p.endpoint));
  for (const endpoint of [
    "http://localhost.example",
    "https://server.local",
    "http://192.168.1.2",
    "https://localhost@remote.test",
    "invalid",
  ])
    assert.equal(local(endpoint), false);
  const i = {
    id: "",
    title: "",
    path: "Secret/a.md",
    stage: 0,
    text: "",
    tags: [],
  };

  assert.equal(allowed(i, p), false);
  assert.equal(
    allowed({ ...i, path: "A.md", tags: ["private/one"] }, p),
    false,
  );
  assert.throws(() =>
    payload({ ...p, endpoint: "http://remote.test" }, "", "key"),
  );
});
test("all provider payloads keep keys out of URLs and prompts", () => {
  for (const [name, url] of Object.entries(endpoints)) {
    const req = payload(
      {
        ...p,
        name,
        endpoint: url || "https://example.org/v1/chat/completions",
      },
      "approved text",
      "dummy-secret",
    );

    assert.match(req.body, /approved text/);
    assert.ok(!(req.url + req.body).includes("dummy-secret"));
    assert.match(JSON.stringify(req.headers), /dummy-secret/);
  }
});
test("saved scope indices describe what accompanies a request", () => {
  assert.equal(scopes[0], "Text only");
  assert.equal(scopes[1], "Text and current item");
  assert.match(scopes[2], /current item and linked notes/);
  assert.match(scopes[3], /current item and search results/);
  assert.throws(
    () => payload({ ...p, endpoint: "invalid" }, "", ""),
    /full endpoint URL/,
  );
});
test("only complete flashcard suggestions can open the editor", () => {
  const card = { question: "What is recall?", answer: "Retrieving a memory." };
  const response = JSON.stringify(card);
  assert.deepEqual(suggestedFlashcard(response), card);
  assert.deepEqual(
    suggestedFlashcard("```json\n" + response + "\n```\n"),
    card,
  );
  for (const s of [
    "plain text",
    "null",
    "{}",
    '{"question":"Q","answer":"  "}',
  ])
    assert.equal(suggestedFlashcard(s), undefined);
});
