import { hasTag, list, root, under, type Item } from "./core";

export const endpoints: Record<string, string> = {
  Ollama: "http://localhost:11434/api/chat",
  "LM Studio": "http://localhost:1234/v1/chat/completions",
  OpenAI: "https://api.openai.com/v1/chat/completions",
  Anthropic: "https://api.anthropic.com/v1/messages",
  Gemini: "https://generativelanguage.googleapis.com/v1beta/models",
  Custom: "",
};
export const scopes = [
  "Text only",
  "Text and current item",
  "Text, current item and linked notes",
  "Text, current item and search results",
];
export interface Provider {
  name: string;
  model: string;
  endpoint: string;
  folders: string;
  tags: string;
  scope: number;
  trust: string;
}
export function local(endpoint: string) {
  try {
    const u = new URL(endpoint);

    return (
      ["127.0.0.1", "[::1]", "localhost"].includes(u.hostname) &&
      ["http:", "https:"].includes(u.protocol) &&
      !u.username &&
      !u.password
    );
  } catch {
    return false;
  }
}
export function allowed(i: Item, c: Provider) {
  return (
    !under(i.path, root) &&
    !list(c.folders).some((d) => under(i.path, d)) &&
    !hasTag(i.tags, c.tags)
  );
}
export function payload(c: Provider, content: string, key: string) {
  let url = c.endpoint;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw Error("Enter a full endpoint URL for this provider.");
  }
  if (
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    !(
      u.protocol === "https:" ||
      (u.protocol === "http:" && (local(url) || c.trust === "Local"))
    )
  )
    throw Error(
      "Use HTTPS for remote providers. Only use HTTP for a trusted local server. Remove credentials, query parameters and fragments from the URL.",
    );
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const model = c.model;
  const messages = [{ role: "user", content }];
  let body: unknown = { model, messages };
  if (c.name === "Anthropic") {
    headers["x-api-key"] = key;
    headers["anthropic-version"] = "2023-06-01";
    body = { model, messages, max_tokens: 1024 };
  } else if (c.name === "Gemini") {
    url = url + "/" + encodeURIComponent(model) + ":generateContent";
    headers["x-goog-api-key"] = key;
    body = { contents: [{ parts: [{ text: content }] }] };
  } else {
    if (key) headers.Authorization = "Bearer " + key;
    if (c.name === "Ollama") body = { model, messages, stream: false };
  }

  return { url, method: "POST", headers, body: JSON.stringify(body) };
}

export function suggestedFlashcard(text: string) {
  try {
    const card = JSON.parse(text.trim().replace(/^```(json)?|```$/gi, ""));
    if (
      typeof card?.question === "string" &&
      card.question.trim() &&
      typeof card.answer === "string" &&
      card.answer.trim()
    )
      return { question: card.question, answer: card.answer };
  } catch {
    return;
  }
}
