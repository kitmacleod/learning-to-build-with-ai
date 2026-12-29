// Runs before every render. Checks each file in projects/ against the schema,
// then writes generated/projects.yml, which the listing on index.qmd reads.
import { parse, stringify } from "stdlib/yaml";
import { repoOf, repoStats } from "./repo-stats.ts";

type Entry = Record<string, unknown>;

const KNOWN = [
  "title", "summary", "link", "repo", "code", "access", "type", "stage",
  "models", "tools", "by", "by-link", "date", "example",
  "archived",
];
const REQUIRED = ["title", "summary", "access", "type", "stage", "by", "date"];

const types = parse(Deno.readTextFileSync("types.yml")) as Entry[];
const typeById = new Map(types.map((t) => [String(t.id), t]));
const stages = parse(Deno.readTextFileSync("stages.yml")) as Entry[];
const stageById = new Map(stages.map((s) => [String(s.id), s]));

const problems: string[] = [];
const projects: Entry[] = [];
let archived = 0;

const isText = (v: unknown): v is string =>
  typeof v === "string" && v.trim() !== "";

const isWebLink = (v: unknown) => {
  if (!isText(v)) return false;
  try {
    return ["http:", "https:"].includes(new URL(v).protocol);
  } catch {
    return false;
  }
};

const toDay = (v: unknown): string | null => {
  const day = String(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const parsed = new Date(`${day}T00:00:00Z`);
  // The round trip rejects days that don't exist, such as 2026-02-30.
  return !isNaN(parsed.getTime()) && parsed.toISOString().startsWith(day)
    ? day
    : null;
};

const files = [...Deno.readDirSync("projects")]
  .filter((f) => f.isFile && /\.ya?ml$/.test(f.name))
  .map((f) => f.name)
  .sort();

for (const file of files) {
  const report = (message: string) =>
    problems.push(`projects/${file}: ${message}`);

  let p: Entry;
  try {
    // The JSON schema keeps dates as written; the default rolls 30 Feb into March.
    p = parse(Deno.readTextFileSync(`projects/${file}`), {
      schema: "json",
    }) as Entry;
  } catch (e) {
    report(`is not valid YAML. ${(e as Error).message}`);
    continue;
  }
  if (typeof p !== "object" || p === null || Array.isArray(p)) {
    report("should hold one project, written as field: value lines.");
    continue;
  }

  const before = problems.length;

  for (const key of Object.keys(p)) {
    if (!KNOWN.includes(key)) {
      report(`"${key}" is not a field. Use: ${KNOWN.join(", ")}.`);
    }
  }
  for (const key of REQUIRED) {
    if (p[key] === undefined || p[key] === null) report(`"${key}" is missing.`);
  }
  for (const key of ["title", "summary", "by"]) {
    if (p[key] != null && !isText(p[key])) report(`"${key}" should be text.`);
  }
  if (p.access != null && p.access !== "open" && p.access !== "private") {
    report(`"access" should be open or private.`);
  }
  if (p.type != null && !typeById.has(String(p.type))) {
    report(`"type" should be one of: ${[...typeById.keys()].join(", ")}.`);
  }
  if (p.stage != null && !stageById.has(String(p.stage))) {
    report(`"stage" should be one of: ${[...stageById.keys()].join(", ")}.`);
  }
  if (p.access === "open" && p.link == null) {
    report(`an open project needs a "link".`);
  }
  for (const key of ["link", "repo", "by-link"]) {
    if (p[key] != null && !isWebLink(p[key])) {
      report(`"${key}" should be a full web address, starting with https://.`);
    }
  }
  if (p.code != null) {
    const counts = typeof p.code === "object" && !Array.isArray(p.code) &&
      Object.values(p.code).every((n) => Number.isInteger(n) && Number(n) > 0);
    if (!isText(p.code) && !counts) {
      report(`"code" should be lines per language, such as { Python: 120 }, or a few words.`);
    } else if (p.access === "open" && repoOf(p.repo ?? p.link)) {
      report(`leave out "code": the site counts it from the public repository.`);
    }
  }
  for (const key of ["models", "tools"]) {
    const v = p[key];
    if (v != null && !(Array.isArray(v) && v.every(isText))) {
      report(`"${key}" should be a list, such as [Claude Code].`);
    }
  }
  const used = [p.models, p.tools].flatMap((v) => Array.isArray(v) ? v : []);
  if (used.length === 0) report(`list at least one entry in "models" or "tools".`);
  for (const key of ["example", "archived"]) {
    if (p[key] != null && typeof p[key] !== "boolean") {
      report(`"${key}" should be true or false.`);
    }
  }
  const day = p.date == null ? null : toDay(p.date);
  if (p.date != null && !day) {
    report(`"date" should be a real day, written like 2026-12-23.`);
  }

  if (problems.length > before) continue;

  // Archived projects keep their file but don't appear on the site.
  if (p.archived) {
    archived++;
    continue;
  }

  const type = typeById.get(String(p.type))!;
  // Names avoid Quarto's own listing fields (author, date, path), which it reformats.
  projects.push({
    id: file.replace(/\.ya?ml$/, ""),
    title: p.title,
    summary: p.summary,
    link: p.link ?? "",
    access: p.access,
    "type-id": type.id,
    "type-label": type.label,
    "type-colour": type.colour,
    "type-shape": type.shape,
    stage: stageById.get(String(p.stage))!.label,
    repo: p.access === "open" ? repoOf(p.repo ?? p.link) : "",
    code: p.code ?? null,
    models: p.models ?? [],
    tools: p.tools ?? [],
    maker: p.by,
    "maker-link": p["by-link"] ?? "",
    day,
    example: p.example ?? false,
  });
}

const order = parse(Deno.readTextFileSync("order.yml")) as string[];
for (const id of order) {
  if (!files.some((f) => f.replace(/\.ya?ml$/, "") === id)) {
    problems.push(`order.yml: "${id}" has no file in projects/.`);
  }
}

if (problems.length > 0) {
  console.error(`\nSome projects need fixing:\n  ${problems.join("\n  ")}\n`);
  Deno.exit(1);
}

// Within a type, projects follow order.yml, then newest first. The types are then
// spread evenly through the page, so that each one shows near the top.
const byType = new Map<unknown, Entry[]>();
for (const p of projects) {
  byType.set(p["type-id"], [...(byType.get(p["type-id"]) ?? []), p]);
}
const rank = (p: Entry) => {
  const i = order.indexOf(String(p.id));
  return i < 0 ? order.length : i;
};
const typeRank = [...typeById.keys()];
const position = new Map<Entry, number>();
for (const group of byType.values()) {
  group.sort((a, b) =>
    rank(a) - rank(b) ||
    String(b.day).localeCompare(String(a.day)) ||
    String(a.title).localeCompare(String(b.title))
  );
  group.forEach((p, i) => position.set(p, i / group.length));
}
// Real projects come before examples.
projects.sort((a, b) =>
  Number(a.example) - Number(b.example) ||
  position.get(a)! - position.get(b)! ||
  typeRank.indexOf(String(a["type-id"])) - typeRank.indexOf(String(b["type-id"]))
);

// A project has a picture when assets/pictures holds one with its file name.
for (const p of projects) {
  const picture = `assets/pictures/${p.id}.webp`;
  try {
    Deno.statSync(picture);
    p.picture = picture;
  } catch {
    p.picture = "";
  }
}

// Lines of code and stars, for projects whose code is public on GitHub.
const stats = await repoStats(projects.map((p) => String(p.repo)).filter(Boolean));
for (const p of projects) {
  p.code ??= stats[String(p.repo)]?.code ?? null;
  p.stars = stats[String(p.repo)]?.stars ?? null;
}

Deno.mkdirSync("generated", { recursive: true });
Deno.writeTextFileSync(
  "generated/projects.yml",
  stringify(projects as unknown as Record<string, unknown>),
);
Deno.writeTextFileSync(
  "generated/types.yml",
  stringify(types.map(({ id, label, meaning, colour, shape }) => ({
    id, label, meaning, colour, shape,
  })) as unknown as Record<string, unknown>),
);
Deno.writeTextFileSync(
  "generated/stages.yml",
  stringify(stages.map(({ id, label, meaning }) => ({ id, label, meaning }))),
);
console.log(
  `Checked ${files.length} projects. ${archived} archived and left out.`,
);
