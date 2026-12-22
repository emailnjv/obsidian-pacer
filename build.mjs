import { build } from "esbuild";
import { copyFile, mkdir, readFile } from "node:fs/promises";

const { version } = JSON.parse(await readFile("manifest.json", "utf8"));
if (version !== JSON.parse(await readFile("package.json", "utf8")).version)
  throw Error("Manifest version mismatch");

await mkdir("dist/pacer", { recursive: true });
await build({
  entryPoints: ["src/main.ts"],
  outfile: "dist/pacer/main.js",
  external: ["obsidian"],
  bundle: true,
  platform: "browser",
  format: "cjs",
  target: "es2022",
  legalComments: "inline",
  banner: {
    js:
      "/*\n" +
      (
        await Promise.all(
          ["ts-fsrs", "@open-spaced-repetition/srs-kit"].map((name) =>
            readFile("node_modules/" + name + "/LICENSE", "utf8"),
          ),
        )
      ).join("\n") +
      "\n*/",
  },
});
for (const name of ["styles.css", "manifest.json"])
  await copyFile(name, "dist/pacer/" + name);
