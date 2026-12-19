import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { aggregateFileMetrics, metricsForContent } from "./code-analysis.js";
import { pathMatchesFilters } from "./discovery.js";
import type {
  AnalysisOptions,
  ComparisonResult,
  FileMetrics,
  LanguageComparison,
  LanguageMetrics,
  MetricTotals,
} from "./types.js";

const execFileAsync = promisify(execFile);
const emptyTotals = (): MetricTotals => ({ files: 0, lines: 0, blank: 0, comment: 0, code: 0 });

export async function resolveCommit(cwd: string, ref: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync("git", ["-C", cwd, "rev-parse", "--verify", `${ref}^{commit}`], {
      encoding: "utf8",
    });
    return stdout.trim();
  } catch {
    if (/^\d+$/.test(ref)) {
      const position = Number(ref);
      const { stdout: countOutput } = await execFileAsync("git", ["-C", cwd, "rev-list", "--count", "HEAD"], {
        encoding: "utf8",
      });
      const count = Number(countOutput.trim());
      if (!Number.isSafeInteger(position) || position < 1 || position > count) {
        throw new Error(
          `Commit number ${ref} does not exist. This repository has ${count} commits; use a number from 1 to ${count} (1 = HEAD).`,
        );
      }
      const { stdout } = await execFileAsync(
        "git",
        ["-C", cwd, "rev-list", "--max-count=1", `--skip=${position - 1}`, "HEAD"],
        { encoding: "utf8" },
      );
      const hash = stdout.trim();
      if (hash) return hash;
    }
    throw new Error(`Git reference does not resolve to a commit: ${ref}`);
  }
}

async function listSnapshotFiles(cwd: string, commit: string): Promise<string[]> {
  const { stdout } = await execFileAsync("git", ["-C", cwd, "ls-tree", "-r", "-z", "--name-only", commit], {
    encoding: "utf8",
    maxBuffer: 100 * 1024 * 1024,
  });
  return stdout.split("\0").filter(Boolean);
}

function readBlob(cwd: string, commit: string, file: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    execFile(
      "git",
      ["-C", cwd, "show", `${commit}:${file}`],
      { encoding: null, maxBuffer: 100 * 1024 * 1024 },
      (error, stdout) => error ? reject(error) : resolve(stdout),
    );
  });
}

async function analyzeSnapshot(
  options: AnalysisOptions,
  commit: string,
): Promise<{ languages: LanguageMetrics[]; warnings: string[] }> {
  const paths = (await listSnapshotFiles(options.cwd, commit))
    .filter((file) => pathMatchesFilters(file, options));
  const files: FileMetrics[] = [];
  const warnings: string[] = [];

  for (const file of paths) {
    try {
      const blob = await readBlob(options.cwd, commit, file);
      if (blob.includes(0)) continue;
      const metrics = metricsForContent(file, blob.toString("utf8"));
      if (metrics) files.push(metrics);
    } catch (error) {
      warnings.push(`${commit.slice(0, 12)}:${file}: ${(error as Error).message}`);
    }
  }
  return { languages: aggregateFileMetrics(files), warnings };
}

function toTotals(row?: LanguageMetrics): MetricTotals {
  if (!row) return emptyTotals();
  return { files: row.files, lines: row.lines, blank: row.blank, comment: row.comment, code: row.code };
}

function subtract(to: MetricTotals, from: MetricTotals): MetricTotals {
  return {
    files: to.files - from.files,
    lines: to.lines - from.lines,
    blank: to.blank - from.blank,
    comment: to.comment - from.comment,
    code: to.code - from.code,
  };
}

function sum(rows: LanguageMetrics[]): MetricTotals {
  return rows.reduce<MetricTotals>((total, row) => ({
    files: total.files + row.files,
    lines: total.lines + row.lines,
    blank: total.blank + row.blank,
    comment: total.comment + row.comment,
    code: total.code + row.code,
  }), emptyTotals());
}

async function diffStats(
  options: AnalysisOptions,
  from: string,
  to: string,
): Promise<{ changedFiles: number; addedLines: number; removedLines: number }> {
  const { stdout } = await execFileAsync(
    "git",
    ["-C", options.cwd, "diff", "--no-renames", "--numstat", from, to, "--"],
    { encoding: "utf8", maxBuffer: 100 * 1024 * 1024 },
  );
  let changedFiles = 0;
  let addedLines = 0;
  let removedLines = 0;
  for (const line of stdout.split(/\r?\n/)) {
    const match = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line);
    if (!match || !pathMatchesFilters(match[3] ?? "", options)) continue;
    changedFiles += 1;
    if (match[1] !== "-") addedLines += Number(match[1]);
    if (match[2] !== "-") removedLines += Number(match[2]);
  }
  return { changedFiles, addedLines, removedLines };
}

export async function compareCommits(
  options: AnalysisOptions,
  fromRef: string,
  toRef: string,
): Promise<ComparisonResult> {
  const from = await resolveCommit(options.cwd, fromRef);
  const to = await resolveCommit(options.cwd, toRef);
  return compareResolvedSnapshots(
    options,
    from,
    to,
    `${fromRef} (${from.slice(0, 12)})`,
    `${toRef} (${to.slice(0, 12)})`,
  );
}

export async function compareResolvedSnapshots(
  options: AnalysisOptions,
  from: string,
  to: string,
  fromLabel: string,
  toLabel: string,
): Promise<ComparisonResult> {
  const [fromSnapshot, toSnapshot, diff] = await Promise.all([
    analyzeSnapshot(options, from),
    analyzeSnapshot(options, to),
    diffStats(options, from, to),
  ]);

  const fromByLanguage = new Map(fromSnapshot.languages.map((row) => [row.language, row]));
  const toByLanguage = new Map(toSnapshot.languages.map((row) => [row.language, row]));
  const languageNames = new Set([...fromByLanguage.keys(), ...toByLanguage.keys()]);
  const languages: LanguageComparison[] = [...languageNames].map((language) => {
    const fromTotals = toTotals(fromByLanguage.get(language));
    const toTotalsValue = toTotals(toByLanguage.get(language));
    return { language, from: fromTotals, to: toTotalsValue, delta: subtract(toTotalsValue, fromTotals) };
  }).sort((a, b) => Math.abs(b.delta.code) - Math.abs(a.delta.code) || a.language.localeCompare(b.language));

  const fromTotal = sum(fromSnapshot.languages);
  const toTotal = sum(toSnapshot.languages);
  return {
    root: options.cwd,
    generatedAt: new Date().toISOString(),
    from: fromLabel,
    to: toLabel,
    ...diff,
    languages,
    total: { language: "Total", from: fromTotal, to: toTotal, delta: subtract(toTotal, fromTotal) },
    warnings: [...fromSnapshot.warnings, ...toSnapshot.warnings],
  };
}
