// Rewrites order.yml from the list in the ISSUE_BODY variable, one "- file-name" a line.
// The issue is only ever read as names, and only names with a file in projects/ count.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const names = (text) =>
  [...text.matchAll(/^- ([a-z0-9][a-z0-9-]*)\s*$/gm)].map((m) => m[1]);
const asked = names(process.env.ISSUE_BODY ?? "");
const unknown = asked.filter((n) =>
  !existsSync(`projects/${n}.yml`) && !existsSync(`projects/${n}.yaml`)
);
if (asked.length === 0 || unknown.length > 0) {
  console.error(unknown.length ? `No such project: ${unknown.join(", ")}` : "No projects listed.");
  process.exit(1);
}
const old = readFileSync("order.yml", "utf8");
const comments = old.split("\n").filter((line) => line.startsWith("#"));
// A project that the list leaves out keeps its line, after the ones it names.
const order = [...new Set([...asked, ...names(old)])];
writeFileSync("order.yml", [...comments, ...order.map((n) => `- ${n}`), ""].join("\n"));
