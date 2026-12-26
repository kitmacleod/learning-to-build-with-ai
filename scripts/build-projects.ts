// Runs before every render. Checks each file in projects/ against the schema,
// then writes generated/projects.yml, which the listing on index.qmd reads.
import { parse, stringify } from "stdlib/yaml";

type Entry = Record<string, unknown>;

const KNOWN = [
  "title", "summary", "link", "access", "type",
  "models", "tools", "by", "by-link", "date", "early", "example",
  "archived",
];
const REQUIRED = ["title", "summary", "access", "type", "by", "date"];

const types = parse(Deno.readTextFileSync("types.yml")) as Entry[];
const typeById = new Map(types.map((t) => [String(t.id), t]));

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
  if (p.access === "open" && p.link == null) {
    report(`an open project needs a "link".`);
  }
  for (const key of ["link", "by-link"]) {
    if (p[key] != null && !isWebLink(p[key])) {
      report(`"${key}" should be a full web address, starting with https://.`);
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
  for (const key of ["early", "example", "archived"]) {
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
    models: p.models ?? [],
    tools: p.tools ?? [],
    maker: p.by,
    "maker-link": p["by-link"] ?? "",
    day,
    early: p.early ?? false,
    example: p.example ?? false,
  });
}

if (problems.length > 0) {
  console.error(`\nSome projects need fixing:\n  ${problems.join("\n  ")}\n`);
  Deno.exit(1);
}

// Open projects come first, because people can look at them. Private ones
// follow, with early-stage work last.
const group = (p: Entry) => p.access === "open" ? 0 : p.early ? 2 : 1;

// Real projects first, then by group, then newest first.
projects.sort((a, b) =>
  Number(a.example) - Number(b.example) ||
  group(a) - group(b) ||
  String(b.day).localeCompare(String(a.day)) ||
  String(a.title).localeCompare(String(b.title))
);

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
console.log(
  `Checked ${files.length} projects. ${archived} archived and left out.`,
);
