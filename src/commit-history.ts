import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { inspectCommit } from "./commit-analysis.js";
import { resolveCommit } from "./compare.js";
import type {
  AnalysisOptions,
  CommitHistoryAuthor,
  CommitHistoryResult,
  CommitInspectionResult,
  CommitLanguageImpact,
  CommitRankingEntry,
} from "./types.js";

const execFileAsync = promisify(execFile);

export interface CommitSelection {
  refs: string[];
  last?: number;
  first?: number;
  all: boolean;
  from?: string;
  to?: string;
  at: string;
  details: boolean;
  top: number;
}

async function revList(cwd: string, args: string[]): Promise<string[]> {
  const { stdout } = await execFileAsync("git", ["-C", cwd, "rev-list", ...args], {
    encoding: "utf8",
    maxBuffer: 100 * 1024 * 1024,
  });
  return stdout.split(/\r?\n/).filter(Boolean);
}

async function rangeCommits(cwd: string, fromRef: string, toRef: string): Promise<string[]> {
  const from = await resolveCommit(cwd, fromRef);
  const to = await resolveCommit(cwd, toRef);
  try {
    await execFileAsync("git", ["-C", cwd, "merge-base", "--is-ancestor", from, to]);
  } catch {
    throw new Error(`Range start ${fromRef} is not an ancestor of ${toRef}.`);
  }
  const afterStart = await revList(cwd, ["--reverse", `${from}..${to}`]);
  return [from, ...afterStart];
}

async function selectCommits(
  cwd: string,
  selection: CommitSelection,
): Promise<{ hashes: string[]; description: string }> {
  if (selection.refs.length > 0) {
    const hashes = await Promise.all(selection.refs.map((ref) => resolveCommit(cwd, ref)));
    return { hashes: [...new Set(hashes)], description: `Selected commits (${selection.refs.join(", ")})` };
  }
  if (selection.from) {
    const hashes = await rangeCommits(cwd, selection.from, selection.to ?? "HEAD");
    return { hashes, description: `Inclusive range ${selection.from} → ${selection.to ?? "HEAD"}` };
  }
  if (selection.last !== undefined) {
    return {
      hashes: await revList(cwd, [`--max-count=${selection.last}`, selection.at]),
      description: `Last ${selection.last} commits at ${selection.at} (newest first)`,
    };
  }
  const allHashes = await revList(cwd, ["--reverse", selection.at]);
  if (selection.first !== undefined) {
    return {
      hashes: allHashes.slice(0, selection.first),
      description: `First ${selection.first} commits reachable from ${selection.at} (oldest first)`,
    };
  }
  return { hashes: allHashes, description: `All commits reachable from ${selection.at} (oldest first)` };
}

function canonicalAuthor(
  commit: CommitInspectionResult,
  aliases: Record<string, string>,
): { name: string; email: string } {
  const lookup = new Map(Object.entries(aliases).map(([key, value]) => [key.toLowerCase(), value]));
  return {
    name: lookup.get(commit.author.name.toLowerCase()) ?? lookup.get(commit.author.email.toLowerCase()) ?? commit.author.name,
    email: commit.author.email,
  };
}

function aggregateAuthors(
  commits: CommitInspectionResult[],
  aliases: Record<string, string>,
): CommitHistoryAuthor[] {
  const rows = new Map<string, CommitHistoryAuthor>();
  for (const commit of commits) {
    const identity = canonicalAuthor(commit, aliases);
    const key = identity.name.toLowerCase();
    const row = rows.get(key) ?? {
      author: identity.name,
      email: identity.email,
      commits: 0,
      changedFiles: 0,
      added: 0,
      removed: 0,
      churn: 0,
      net: 0,
      codeDelta: 0,
    };
    row.commits += 1;
    row.changedFiles += commit.changedFiles;
    row.added += commit.addedLines;
    row.removed += commit.removedLines;
    row.churn += commit.churn;
    row.net += commit.netLines;
    row.codeDelta += commit.codeDelta;
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.commits - a.commits || b.churn - a.churn || a.author.localeCompare(b.author));
}

function aggregateLanguages(commits: CommitInspectionResult[]): CommitLanguageImpact[] {
  const rows = new Map<string, CommitLanguageImpact>();
  for (const commit of commits) {
    for (const language of commit.languages) {
      const row = rows.get(language.language) ?? {
        language: language.language,
        files: 0,
        added: 0,
        removed: 0,
        churn: 0,
        net: 0,
        codeDelta: 0,
        commentDelta: 0,
        blankDelta: 0,
      };
      row.files += language.files;
      row.added += language.added;
      row.removed += language.removed;
      row.churn += language.churn;
      row.net += language.net;
      row.codeDelta += language.codeDelta;
      row.commentDelta += language.commentDelta;
      row.blankDelta += language.blankDelta;
      rows.set(language.language, row);
    }
  }
  return [...rows.values()].sort((a, b) => b.churn - a.churn || Math.abs(b.codeDelta) - Math.abs(a.codeDelta));
}

function rankingEntry(commit: CommitInspectionResult): CommitRankingEntry {
  return {
    hash: commit.hash,
    date: commit.author.date,
    author: commit.author.name,
    email: commit.author.email,
    subject: commit.subject,
    changedFiles: commit.changedFiles,
    added: commit.addedLines,
    removed: commit.removedLines,
    churn: commit.churn,
    net: commit.netLines,
    codeDelta: commit.codeDelta,
  };
}

function rank(
  commits: CommitInspectionResult[],
  top: number,
  score: (commit: CommitInspectionResult) => number,
): CommitRankingEntry[] {
  return [...commits]
    .sort((a, b) => score(b) - score(a) || b.churn - a.churn || a.hash.localeCompare(b.hash))
    .slice(0, top)
    .map(rankingEntry);
}

export async function analyzeCommitHistory(
  options: AnalysisOptions,
  selection: CommitSelection,
): Promise<CommitHistoryResult> {
  const selected = await selectCommits(options.cwd, selection);
  if (selected.hashes.length === 0) throw new Error("No commits matched the requested selection.");

  const commits: CommitInspectionResult[] = [];
  for (const hash of selected.hashes) commits.push(await inspectCommit(options, hash));

  const authors = aggregateAuthors(commits, options.aliases);
  const languages = aggregateLanguages(commits);
  const uniqueFiles = new Set(commits.flatMap((commit) => commit.files.map((file) => file.path)));
  const warnings = commits.flatMap((commit) => commit.warnings.map((warning) => `${commit.hash.slice(0, 12)}: ${warning}`));

  return {
    root: options.cwd,
    generatedAt: new Date().toISOString(),
    selection: selected.description,
    details: selection.details,
    summary: {
      commits: commits.length,
      contributors: authors.length,
      changedFileTouches: commits.reduce((sum, commit) => sum + commit.changedFiles, 0),
      uniqueFiles: uniqueFiles.size,
      added: commits.reduce((sum, commit) => sum + commit.addedLines, 0),
      removed: commits.reduce((sum, commit) => sum + commit.removedLines, 0),
      churn: commits.reduce((sum, commit) => sum + commit.churn, 0),
      net: commits.reduce((sum, commit) => sum + commit.netLines, 0),
      codeDelta: commits.reduce((sum, commit) => sum + commit.codeDelta, 0),
      commentDelta: commits.reduce((sum, commit) => sum + commit.commentDelta, 0),
      blankDelta: commits.reduce((sum, commit) => sum + commit.blankDelta, 0),
    },
    authors,
    languages,
    rankings: {
      mostAdded: rank(commits, selection.top, (commit) => commit.addedLines),
      mostRemoved: rank(commits, selection.top, (commit) => commit.removedLines),
      highestChurn: rank(commits, selection.top, (commit) => commit.churn),
      mostFilesChanged: rank(commits, selection.top, (commit) => commit.changedFiles),
      largestCodeGrowth: rank(commits.filter((commit) => commit.codeDelta > 0), selection.top, (commit) => commit.codeDelta),
      largestCodeReduction: rank(commits.filter((commit) => commit.codeDelta < 0), selection.top, (commit) => -commit.codeDelta),
    },
    commits,
    warnings,
  };
}
