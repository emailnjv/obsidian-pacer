import { safe, type Item, type Kind } from "./core";
import { signature } from "./guides";
import type { Decision } from "./migration";
import { companions, mappings } from "./catalog";
import {
  appendSection,
  editNote,
  setKind,
  split,
  type Edit,
} from "./literature";
import type Pacer from "./main";

export async function guarded(
  p: Pacer,
  i: Item,
  change: (raw: string) => string,
) {
  const file = p.store.file(i.path);
  if (!file) throw Error("Note unavailable. Your draft is unchanged.");
  const raw = await p.app.vault.read(file);
  if ((await signature(raw)) !== i.revision)
    throw Error(
      "Note changed. Reopen the note before saving. Your draft is unchanged.",
    );
  const next = change(raw);
  if (next === raw) return;
  await p.app.vault.process(file, (current) => {
    if (current !== raw || file.path !== i.path)
      throw Error("Note changed during save. Your draft is unchanged.");
    return next;
  });
  i.revision = await signature(next);
  p.catalog.invalidate(i.path);
}

export async function saveLearning(
  p: Pacer,
  i: Item,
  kind?: Kind,
  reflection = "",
  connection = false,
) {
  if (!kind && !reflection) return;
  const edit: Edit = kind
    ? { kind }
    : {
        section: connection ? "Connections" : "Interpretation",
        text: reflection,
      };
  const state = await p.catalog.get(p.c);
  const current = state.byId.get(i.id);
  if (
    !current ||
    i.path !== current.path ||
    current.revision !== i.revision ||
    current.reading?.original !== i.reading?.original
  )
    throw Error(
      "The source changed. Reopen the review before saving. Your draft is unchanged.",
    );
  if (i.insight || i.reading?.quote !== undefined) {
    await guarded(p, i, (raw) => editNote(i, raw, p.store.codec, edit));
  } else if (i.reading) {
    const source = p.store.file(i.path);
    if (!source || source.stat.mtime !== i.modified)
      throw Error("The highlight changed. Reopen the review before saving.");
    const path =
      i.reading.companion ?? companions + "/" + (await signature(i.id)) + ".md";
    const file = p.store.file(path);
    const change = (raw: string) => {
      const { fm, body, header } = split(raw, p.store.codec);
      if (fm.pacer_passage !== i.id)
        throw Error(
          "This saved note belongs to a different highlight. Check its source link.",
        );
      if ("kind" in edit)
        return (
          "---\n" +
          p.store.codec.print(setKind(fm, edit.kind)).trimEnd() +
          "\n---\n" +
          body
        );
      return header + appendSection(body, edit.section, edit.text);
    };
    if (file) await p.app.vault.process(file, change);
    else
      await p.store.write(
        path,
        change(
          "---\npacer_passage: " +
            JSON.stringify(i.id) +
            "\n---\nSource: [[" +
            safe(i.path.slice(0, -3)) +
            "#^bo-" +
            i.reading.annotation +
            "]]\n\n## Interpretation\n\n## Connections\n",
        ),
      );
    i.reading.companion = path;
    p.catalog.invalidate(path);
  }
  if (kind && i.reading) {
    const prior = state.classifications.get(i.id) ?? [];
    const other = i.reading.conflicts?.some((k) => k !== kind);
    if (other || prior.some((d) => d.to !== kind)) {
      await saveDecisions(p, [
        decision(
          "class:" + i.id,
          kind,
          prior.map((d) => d.id),
        ),
      ]);
      i.reading.conflicts = [kind];
    }
  }
  if (kind) i.kind = kind;
}

export async function saveDecisions(p: Pacer, records: Decision[]) {
  const path = mappings + "/" + crypto.randomUUID() + ".md";
  await p.store.write(
    path,
    records.map((r) => "- " + JSON.stringify(r)).join("\n") + "\n",
  );
  p.catalog.invalidate(path);
}
export function decision(
  from: string,
  to: string,
  replaces: string[] = [],
): Decision {
  return { v: 1, id: crypto.randomUUID(), from, to, replaces };
}
