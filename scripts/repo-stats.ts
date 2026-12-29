// Counts lines of code and reads the stars of public GitHub repositories.
// Results are kept in generated/repo-stats.json for a day, so that previews stay fast.
export type Stats = { stars: number | null; code: Record<string, number> | null };

const CACHE = "generated/repo-stats.json";
const DAY = 24 * 60 * 60 * 1000;

const LANGUAGES: Record<string, string> = {
  js: "JavaScript", mjs: "JavaScript", cjs: "JavaScript", jsx: "JavaScript",
  ts: "TypeScript", tsx: "TypeScript", vue: "Vue", svelte: "Svelte",
  py: "Python", r: "R", jl: "Julia", sql: "SQL", sh: "Shell", lua: "Lua",
  go: "Go", rs: "Rust", java: "Java", kt: "Kotlin", swift: "Swift", c: "C",
  cpp: "C++", cs: "C#", rb: "Ruby", php: "PHP",
  html: "HTML", ejs: "HTML", css: "CSS", scss: "CSS",
};
// Outside libraries and built pages, which aren't the project's own code.
const SKIP = /(^|\/)(vendor|node_modules|site_libs|dist|build|_site|_freeze)\/|\.min\.|(^|\/)worker-configuration\.d\.ts$/i;
// Pages that a project's own scripts write, so counting them would count that work twice.
const GENERATED = new Set([
  "kitmacleod/future-climate-explorer/uk/methodology.html",
  "kitmacleod/future-climate-explorer/europe/methodology.html",
]);

/** The "owner/name" of the repository behind a github.com or github.io address. */
export function repoOf(link: unknown): string {
  const { hostname, pathname } = new URL(String(link));
  const [first, second] = pathname.split("/").filter(Boolean);
  if (hostname === "github.com" && second) {
    return `${first}/${second.replace(/\.git$/, "")}`;
  }
  const owner = hostname.match(/^([\w-]+)\.github\.io$/)?.[1];
  return owner ? `${owner}/${first ?? hostname}` : "";
}

const filled = (text: string) => text.split("\n").filter((line) => line.trim() !== "").length;

/** Lines per language in one file. The styles and scripts inside a web page count as CSS and JavaScript. */
export function linesIn(language: string, text: string): Record<string, number> {
  if (language !== "HTML") return { [language]: filled(text) };
  const inside = { CSS: 0, JavaScript: 0 };
  const rest = text.replace(
    /<(style|script)\b([^>]*)>([\s\S]*?)<\/\1>/gi,
    (whole, tag, attributes, content) => {
      if (/type=["']?application\//i.test(attributes)) return whole; // Data, such as structured data.
      inside[tag.toLowerCase() === "style" ? "CSS" : "JavaScript"] += filled(content);
      return "";
    },
  );
  return { HTML: filled(rest), ...inside };
}

async function countLines(repo: string): Promise<Record<string, number>> {
  const dir = await Deno.makeTempDir();
  try {
    const clone = await new Deno.Command("git", {
      args: ["clone", "--quiet", "--depth", "1", `https://github.com/${repo}`, dir],
      env: { GIT_TERMINAL_PROMPT: "0", GIT_LFS_SKIP_SMUDGE: "1" },
    }).output();
    if (!clone.success) throw new Error(new TextDecoder().decode(clone.stderr).trim());
    const listed = await new Deno.Command("git", { args: ["-C", dir, "ls-files", "-z"] }).output();
    const paths = new TextDecoder().decode(listed.stdout).split("\0").filter(Boolean);
    const builtDocs = paths.some((p) => p.startsWith("docs/site_libs/"));
    const lines: Record<string, number> = {};
    for (const path of paths) {
      const language = LANGUAGES[path.split(".").pop()!.toLowerCase()];
      if (!language || SKIP.test(path) || GENERATED.has(`${repo}/${path}`) || (builtDocs && path.startsWith("docs/"))) continue;
      if (!(await Deno.lstat(`${dir}/${path}`)).isFile) continue;
      const text = await Deno.readTextFile(`${dir}/${path}`);
      for (const [name, count] of Object.entries(linesIn(language, text))) {
        if (count > 0) lines[name] = (lines[name] ?? 0) + count;
      }
    }
    return lines;
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
}

async function countStars(repo: string): Promise<number> {
  const token = Deno.env.get("GITHUB_TOKEN");
  const response = await fetch(`https://api.github.com/repos/${repo}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`GitHub answered ${response.status}: ${body.message}`);
  return body.stargazers_count;
}

export async function repoStats(repos: string[]): Promise<Record<string, Stats>> {
  const wanted = [...new Set(repos)];
  try {
    const cache = JSON.parse(await Deno.readTextFile(CACHE));
    if (Date.now() - cache.at < DAY && wanted.every((r) => r in cache.stats)) return cache.stats;
  } catch { /* No usable cache, so count again. */ }

  const problems: string[] = [];
  const attempt = async <T>(repo: string, work: Promise<T>): Promise<T | null> => {
    try {
      return await work;
    } catch (e) {
      problems.push(`${repo}: ${(e as Error).message}`);
      return null;
    }
  };
  const stats: Record<string, Stats> = {};
  await Promise.all(wanted.map(async (repo) => {
    const [stars, code] = await Promise.all([
      attempt(repo, countStars(repo)),
      attempt(repo, countLines(repo)),
    ]);
    stats[repo] = { stars, code };
  }));

  if (problems.length > 0) {
    const message = `Could not read some repositories:\n  ${problems.join("\n  ")}`;
    // On GitHub, stop: the published site stays as it was rather than losing figures.
    if (Deno.env.get("CI")) throw new Error(message);
    console.warn(`${message}\nTheir cards will leave those figures out.`);
  } else {
    await Deno.mkdir("generated", { recursive: true });
    await Deno.writeTextFile(CACHE, JSON.stringify({ at: Date.now(), stats }));
  }
  return stats;
}
