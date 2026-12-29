## TypeScript code graph

Use `inspect_typescript_graph` on `obsidian-pacer-graph` before searching or editing code for a task in this repository, including when the chat started elsewhere. Start with a relevant symbol lookup, tour, or entry point. Use traces for callers and impact, and details for types and signatures. Query again after edits when the answer depends on changed relationships.

The graph covers the PACER plugin and its TypeScript tests. Inspect build scripts, CSS, and manifests directly. Read the source for implementation details the graph omits. Run the usual checks after changes. If the tool is missing, check the Codex MCP registration and use the local TTSC fallback when available. If the graph cannot run, mention the gap and continue from source.

For the plugin entry point, look up `onload`. TTSC names the default export’s method `default.onload` in `src/main.ts`.

The graph uses a separate TypeScript 7 toolchain. Keep the plugin on its existing TypeScript version. To register the graph on another machine, install `@ttsc/graph@0.41.2`, `ttsc@0.41.2`, and `typescript@7.1.2` together in a separate directory, then run the following from this checkout using the absolute path to that installation.

```sh
codex mcp add obsidian-pacer-graph -- /path/to/node_modules/.bin/ttsc-graph --cwd "$PWD" --tsconfig "$PWD/tsconfig.graph.json" --runExternalCode=false
```
