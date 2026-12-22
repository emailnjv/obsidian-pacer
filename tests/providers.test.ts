import test from "node:test";
import assert from "node:assert/strict";
import { allowed, local, endpoints, payload } from "../src/providers";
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
