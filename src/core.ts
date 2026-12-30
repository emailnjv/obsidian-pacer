export const types = [
  "Procedural",
  "Analogous",
  "Conceptual",
  "Evidence",
  "Reference",
] as const;
export type Kind = (typeof types)[number];
export const typeUses: Record<Kind, string> = {
  Procedural: "Follow a sequence of steps.",
  Analogous: "Use a comparison to explain an idea.",
  Conceptual: "Explain how or why something works.",
  Evidence: "Support or challenge a claim.",
  Reference: "Look up a detail when you need it.",
};
export const exercises: Record<Kind, string> = {
  Procedural:
    "Can you list the steps from memory? | How would you use these steps in a new situation?",
  Analogous:
    "What do the two things have in common? | Where does the comparison break down? | What other comparison would help explain this?",
  Conceptual:
    "How would you explain it in your own words? | What would change if one assumption were wrong?",
  Evidence:
    "Which claim does this support or challenge? | What limits the conclusions you can draw?",
  Reference:
    "When would you look up this detail? | Where could you check it? | Which detail would be useful to remember?",
};
export const stages = [
  "Fleeting",
  "Literature",
  "Permanent",
  "Project",
  "Structure",
] as const;
export const folders = stages.map((name, i) => `${i + 1} - ${name}`);
export const root = "8 - Pacer",
  handbook = "5 - Structure/PACER Handbook";
export const defaults = {
  enrolled: [] as string[],
  vocabularyDefaults: { general: true, technical: true, domain: true },
  vocabularyOverrides: {} as Record<string, boolean>,
  vocabularyMigrations: {} as Record<string, true>,
  minutes: 20,
  weights: [35, 20, 20, 10, 10, 5, 15],
  discovery: {
    daily: "Notes",
    meeting: "Discussion, Decisions, DoodleNote",
    ticket: "Notes",
    sprint: "Retrospective",
  },
  sections: ["Rediscover", "BookOrbit", "Slip-box", "Progress"],
  paths: folders,
  include: "",
  exclude: "3 - Permanent/Daily",
  allow: "",
  block: "",
  fallback: false,
  overrides: {} as Record<string, boolean>,
  prompts: { ...exercises },
  days: [2, 7, 21, 5, 14],
  typeDays: [3, 10, 7, 10, 14],
};
export type Config = typeof defaults;
export interface Item {
  id: string;
  path: string;
  title: string;
  stage: number;
  tags: string[];
  kind?: Kind;
  text: string;
  url?: string;
  book?: string;
  mode?: string;
  connections?: number;
  unmatched?: number;
  guide?: number;
  passage?: string;
  reading?: {
    account: string;
    source: string;
    annotation: number;
    collection?: string;
    medium?: "book" | "article";
    original?: string;
    quote?: string;
    companion?: string;
    earlier?: string[];
    conflicts?: Kind[];
  };
  insight?: {
    source: string;
    excerpt: string;
    anchor: string;
    section: string;
    path?: string;
    original: string;
  };
  word?: {
    term?: string;
    domains?: string[];
    classification?: "general" | "technical" | "domain";
    migrated?: boolean;
    language: string;
    hint: string;
    context: string[];
  };
  notice?: string;
  revision?: string;
  modified?: number;
  card?: {
    q: string;
    a: string;
    file: string;
    round: string;
    due: number;
    last?: number;
  };
}
export function list(s: string) {
  return s
    .split(/[,\n]/)
    .map((x) => x.trim().replace(/^#|\/$/g, ""))
    .filter(Boolean);
}
export function under(path: string, folder: string) {
  return !!folder && (path === folder || path.startsWith(folder + "/"));
}
export function hasTag(tags: string[], rules: string) {
  return list(rules).some((r) =>
    tags.some((t) => under(t.toLowerCase(), r.toLowerCase())),
  );
}
export function eligible(path: string, tags: string[], c: Config) {
  if (under(path, root) || under(path, handbook)) return false;
  if (Object.hasOwn(c.overrides, path)) return c.overrides[path];
  if (hasTag(tags, c.block)) return false;
  if (hasTag(tags, c.allow)) return true;

  const yes = [...c.paths, ...list(c.include)]
    .filter((x) => under(path, x))
    .sort((a, b) => b.length - a.length)[0];
  const no = list(c.exclude)
    .filter((x) => under(path, x))
    .sort((a, b) => b.length - a.length)[0];

  return no || yes ? (yes?.length ?? 0) > (no?.length ?? 0) : c.fallback;
}
export function kindOf(tags: string[]) {
  return types.find((k) =>
    tags.some((t) => t.toLowerCase() === "pacer/" + k.toLowerCase()),
  );
}
export function clean(s: string) {
  return s
    .replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, "")
    .split(/^# Back Matter/im)[0]
    .replace(/```[\s\S]*?```|<!--[^]*?-->/g, "")
    .trim();
}
export function safe(s: string) {
  return s.replace(/<%/g, "&lt;%").replace(/%>/g, "%&gt;");
}
export function webLink(s: unknown) {
  if (typeof s !== "string") return;
  try {
    const u = new URL(s);

    if (["http:", "https:"].includes(u.protocol) && !u.username && !u.password)
      return u.href;
  } catch {
    return;
  }
}

export interface EventRow {
  id: string;
  at: number;
  target: string;
  action: string;
  until?: number;
  interval?: number;
  round?: string;
  revision?: string;
  grade?: 1 | 2 | 3 | 4;
}
export const day = 86400000;
export function interval(i: Item, c: Config) {
  const stage = c.days[i.stage] || 7;
  const type = i.kind ? c.typeDays[types.indexOf(i.kind)] : stage;

  return (day * (stage + type)) / 2;
}
export function prompt(i: Item, c: Config, n: number) {
  const stage =
    [
      "Choose one thought worth keeping.",
      "Pick one idea from this source.",
      "Consider how this idea fits with a related note.",
      "Think of a problem in this project.",
      "Pick one idea that needs a clearer link.",
    ][i.stage] ?? "What would make this useful?";
  if (i.guide !== undefined) return i.text;
  const options = i.kind
    ? c.prompts[i.kind]
        .split("|")
        .map((x) => x.trim())
        .filter(Boolean)
    : [];

  return [stage, options[n % options.length]].filter(Boolean).join(" ");
}
export function score(i: Item, history: EventRow[], c: Config, now: number) {
  const prev = history.filter((e) => e.target === i.id && !e.grade).at(-1);
  if (!prev) return 1;
  const wait =
    (prev.interval ?? interval(i, c)) *
    (prev.action === "Sooner" ? 0.25 : prev.action === "Less often" ? 2 : 1);

  return (now - prev.at) / wait;
}
export function due(i: Item, h: EventRow[], c: Config, now: number, boost = 1) {
  const last = h.filter((e) => e.target === i.id && !e.grade).at(-1);
  if (
    h.some(
      (e) => e.target === i.id && e.action === "Snooze" && (e.until ?? 0) > now,
    )
  )
    return false;
  if (last?.action === "Snooze") return now >= (last.until ?? 0);

  return !last || score(i, h, c, now) * boost >= 1;
}

export function byTarget(h: EventRow[]) {
  const groups = new Map<string, EventRow[]>();
  for (const row of h) {
    const group = groups.get(row.target) ?? [];
    group.push(row);
    groups.set(row.target, group);
  }
  return groups;
}
export function settings(value?: Partial<Config>): Config {
  const c = { ...structuredClone(defaults), ...value };
  c.weights = defaults.weights.map((fallback, n) => c.weights[n] ?? fallback);
  c.vocabularyDefaults = {
    ...defaults.vocabularyDefaults,
    ...c.vocabularyDefaults,
  };
  c.discovery = { ...defaults.discovery, ...c.discovery };
  return c;
}
export function permitted(path: string, tags: string[], c: Config) {
  return (
    c.overrides[path] !== false &&
    !hasTag(tags, c.block) &&
    !list(c.exclude).some((d) => d !== "3 - Permanent/Daily" && under(path, d))
  );
}
