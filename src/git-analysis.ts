import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { AnalysisOptions, AuthorMetrics, FileMetrics } from "./types.js";

const execFileAsync = promisify(execFile);

interface MutableAuthor {
  author: string;
  commits: number;
  added: number;
  removed: number;
  activeLines: number;
  languages: Map<string, number>;
}

function aliasResolver(aliases: Record<string, string>): (name: string, email?: string) => string {
  const normalized = new Map(Object.entries(aliases).map(([from, to]) => [from.trim().toLowerCase(), to]));
  return (name, email) => {
    if (name === "Not Committed Yet") return "Uncommitted";
    return normalized.get(name.trim().toLowerCase())
      ?? (email ? normalized.get(email.replace(/^<|>$/g, "").trim().toLowerCase()) : undefined)
      ?? name
      ?? email
      ?? "Unknown";
  };
}

function getAuthor(map: Map<string, MutableAuthor>, author: string): MutableAuthor {
  const existing = map.get(author);
  if (existing) return existing;
  const created = { author, commits: 0, added: 0, removed: 0, activeLines: 0, languages: new Map<string, number>() };
  map.set(author, created);
  return created;
}

async function trackedFiles(cwd: string): Promise<Set<string>> {
  const { stdout } = await execFileAsync("git", ["-C", cwd, "ls-files", "-z"], {
    encoding: "utf8",
    maxBuffer: 100 * 1024 * 1024,
  });
  return new Set(stdout.split("\0").filter(Boolean));
}

async function analyzeHistory(
  options: AnalysisOptions,
  selectedFiles: Set<string>,
  authors: Map<string, MutableAuthor>,
  resolveAlias: (name: string, email?: string) => string,
): Promise<void> {
  const args = ["-C", options.cwd, "log", "--numstat", "--format=%x1e%aN%x1f%aE"];
  if (options.since) args.push(`--since=${options.since}`);
  if (options.until) args.push(`--until=${options.until}`);

  const { stdout } = await execFileAsync("git", args, { encoding: "utf8", maxBuffer: 200 * 1024 * 1024 });
  for (const chunk of stdout.split("\x1e").slice(1)) {
    const lines = chunk.replace(/^\r?\n/, "").split(/\r?\n/);
    const [name = "Unknown", email = ""] = (lines.shift() ?? "").split("\x1f");
    let added = 0;
    let removed = 0;
    let touched = false;

    for (const line of lines) {
      const match = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line);
      if (!match || !selectedFiles.has(match[3] ?? "")) continue;
      touched = true;
      if (match[1] !== "-") added += Number(match[1]);
      if (match[2] !== "-") removed += Number(match[2]);
    }

    if (touched) {
      const row = getAuthor(authors, resolveAlias(name, email));
      row.commits += 1;
      row.added += added;
      row.removed += removed;
    }
  }
}

async function blameFile(
  options: AnalysisOptions,
  file: FileMetrics,
  authors: Map<string, MutableAuthor>,
  resolveAlias: (name: string, email?: string) => string,
): Promise<void> {
  const { stdout } = await execFileAsync(
    "git",
    ["-C", options.cwd, "blame", "--line-porcelain", "--", file.path],
    { encoding: "utf8", maxBuffer: 100 * 1024 * 1024 },
  );

  let name = "Unknown";
  let email = "";
  let lineIndex = 0;
  for (const line of stdout.split(/\r?\n/)) {
    if (/^[0-9a-f^]{40,64} \d+ \d+(?: \d+)?$/.test(line)) {
      name = "Unknown";
      email = "";
    } else if (line.startsWith("author ")) {
      name = line.slice(7);
    } else if (line.startsWith("author-mail ")) {
      email = line.slice(12).replace(/^<|>$/g, "");
    } else if (line.startsWith("\t")) {
      if (file.kinds[lineIndex] === "code") {
        const author = getAuthor(authors, resolveAlias(name, email));
        author.activeLines += 1;
        author.languages.set(file.language, (author.languages.get(file.language) ?? 0) + 1);
      }
      lineIndex += 1;
    }
  }
}

export async function analyzeGit(
  options: AnalysisOptions,
  files: FileMetrics[],
): Promise<{ authors: AuthorMetrics[]; warnings: string[] }> {
  const authors = new Map<string, MutableAuthor>();
  const warnings: string[] = [];
  const resolveAlias = aliasResolver(options.aliases);
  const selectedPaths = new Set(files.map((file) => file.path));

  try {
    await analyzeHistory(options, selectedPaths, authors, resolveAlias);
  } catch (error) {
    warnings.push(`Git history: ${(error as Error).message}`);
  }

  const tracked = await trackedFiles(options.cwd);
  for (const file of files) {
    if (!tracked.has(file.path)) continue;
    try {
      await blameFile(options, file, authors, resolveAlias);
    } catch (error) {
      warnings.push(`Git blame ${file.path}: ${(error as Error).message}`);
    }
  }

  const totalActive = [...authors.values()].reduce((sum, author) => sum + author.activeLines, 0);
  const languageTotals = new Map<string, number>();
  for (const author of authors.values()) {
    for (const [language, lines] of author.languages) {
      languageTotals.set(language, (languageTotals.get(language) ?? 0) + lines);
    }
  }
  return {
    authors: [...authors.values()]
      .map(({ languages, ...author }) => ({
        ...author,
        share: totalActive === 0 ? 0 : (author.activeLines / totalActive) * 100,
        languageOwnership: [...languages]
          .map(([language, activeLines]) => ({
            language,
            activeLines,
            share: (activeLines / (languageTotals.get(language) ?? activeLines)) * 100,
          }))
          .sort((a, b) => b.activeLines - a.activeLines || a.language.localeCompare(b.language)),
      }))
      .sort((a, b) => b.activeLines - a.activeLines || b.added - a.added || a.author.localeCompare(b.author)),
    warnings,
  };
}
