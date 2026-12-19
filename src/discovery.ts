import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import fg from "fast-glob";
import ignore from "ignore";
import { minimatch } from "minimatch";
import type { AnalysisOptions } from "./types.js";

const execFileAsync = promisify(execFile);

const generatedDirectories = new Set([
  "node_modules", "vendor", "dist", "build", "coverage", ".next", ".nuxt", ".output",
  "target", "bin", "obj", ".gradle", "Pods", "DerivedData", "__pycache__", ".venv", "venv",
]);

const generatedFiles = new Set([
  "package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "pnpm-lock.yaml", "bun.lock", "bun.lockb",
  "Cargo.lock", "Gemfile.lock", "composer.lock", "poetry.lock", "Pipfile.lock", "go.sum",
]);

function normalize(relativePath: string): string {
  return relativePath.split(path.sep).join("/").replace(/^\.\//, "");
}

export async function isGitRepository(cwd: string): Promise<boolean> {
  try {
    await execFileAsync("git", ["-C", cwd, "rev-parse", "--is-inside-work-tree"], { encoding: "utf8" });
    return true;
  } catch {
    return false;
  }
}

async function gitFiles(cwd: string): Promise<string[]> {
  const { stdout } = await execFileAsync(
    "git",
    ["-C", cwd, "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { encoding: "utf8", maxBuffer: 100 * 1024 * 1024 },
  );
  return stdout.split("\0").filter(Boolean).map(normalize);
}

async function filesystemFiles(cwd: string, respectIgnore: boolean): Promise<string[]> {
  const files = await fg("**/*", {
    cwd,
    onlyFiles: true,
    dot: true,
    followSymbolicLinks: false,
    unique: true,
    ignore: [".git/**"],
  });
  if (!respectIgnore) return files.map(normalize);

  let rules = "";
  try {
    rules = await readFile(path.join(cwd, ".gitignore"), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const filter = ignore().add(rules);
  return files.map(normalize).filter((file) => !filter.ignores(file));
}

function matches(file: string, patterns: string[]): boolean {
  return patterns.some((pattern) => minimatch(file, pattern, {
    dot: true,
    matchBase: !pattern.includes("/"),
  }));
}

function looksGenerated(file: string): boolean {
  const segments = file.split("/");
  const basename = segments.at(-1) ?? file;
  if (segments.some((segment) => generatedDirectories.has(segment))) return true;
  if (generatedFiles.has(basename)) return true;
  return /(?:\.min\.(?:js|css)|\.generated\.[^.]+|\.g\.(?:dart|cs)|_generated\.[^.]+)$/i.test(basename);
}

export async function discoverFiles(options: AnalysisOptions, gitRepository: boolean): Promise<string[]> {
  let files = gitRepository && options.respectIgnore
    ? await gitFiles(options.cwd)
    : await filesystemFiles(options.cwd, options.respectIgnore);

  files = files.filter((file) => file !== ".git" && !file.startsWith(".git/"));
  if (options.include.length > 0) files = files.filter((file) => matches(file, options.include));
  if (options.extensions.length > 0) {
    const allowed = new Set(options.extensions.map((extension) => extension.replace(/^\./, "").toLowerCase()));
    files = files.filter((file) => allowed.has(path.extname(file).slice(1).toLowerCase()));
  }
  if (options.exclude.length > 0) files = files.filter((file) => !matches(file, options.exclude));
  if (options.excludeGenerated) files = files.filter((file) => !looksGenerated(file));

  return [...new Set(files)].sort((a, b) => a.localeCompare(b));
}

export function pathMatchesFilters(file: string, options: AnalysisOptions): boolean {
  const normalized = normalize(file);
  if (options.include.length > 0 && !matches(normalized, options.include)) return false;
  if (options.extensions.length > 0) {
    const extension = path.extname(normalized).slice(1).toLowerCase();
    if (!options.extensions.map((item) => item.replace(/^\./, "").toLowerCase()).includes(extension)) return false;
  }
  if (options.exclude.length > 0 && matches(normalized, options.exclude)) return false;
  if (options.excludeGenerated && looksGenerated(normalized)) return false;
  return normalized !== ".git" && !normalized.startsWith(".git/");
}
