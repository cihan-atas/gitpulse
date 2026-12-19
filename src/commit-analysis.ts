import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { metricsForContent } from "./code-analysis.js";
import { resolveCommit } from "./compare.js";
import { pathMatchesFilters } from "./discovery.js";
import { detectLanguage } from "./languages.js";
import type {
  AnalysisOptions,
  CommitFileChange,
  CommitInspectionResult,
  CommitLanguageImpact,
} from "./types.js";

const execFileAsync = promisify(execFile);

async function emptyTree(cwd: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("git", ["-C", cwd, "hash-object", "-t", "tree", "--stdin"], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => { stdout += chunk; });
    child.stderr.on("data", (chunk: string) => { stderr += chunk; });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `git hash-object exited with code ${code}`));
    });
    child.stdin.end();
  });
}

async function commitMetadata(cwd: string, hash: string): Promise<{
  parents: string[];
  author: CommitInspectionResult["author"];
  committer: CommitInspectionResult["committer"];
  subject: string;
  body: string;
}> {
  const format = "%H%x00%P%x00%aN%x00%aE%x00%aI%x00%cN%x00%cE%x00%cI%x00%s%x00%b";
  const { stdout } = await execFileAsync("git", ["-C", cwd, "show", "-s", `--format=${format}`, hash], {
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  const fields = stdout.split("\0");
  return {
    parents: (fields[1] ?? "").split(" ").filter(Boolean),
    author: { name: fields[2] ?? "Unknown", email: fields[3] ?? "", date: fields[4] ?? "" },
    committer: { name: fields[5] ?? "Unknown", email: fields[6] ?? "", date: fields[7] ?? "" },
    subject: fields[8] ?? "",
    body: (fields.slice(9).join("\0")).trim(),
  };
}

async function changedFiles(
  options: AnalysisOptions,
  base: string,
  hash: string,
): Promise<CommitFileChange[]> {
  const { stdout } = await execFileAsync(
    "git",
    ["-C", options.cwd, "diff", "--no-renames", "--numstat", base, hash, "--"],
    { encoding: "utf8", maxBuffer: 100 * 1024 * 1024 },
  );
  const files: CommitFileChange[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    const match = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(line);
    if (!match || !pathMatchesFilters(match[3] ?? "", options)) continue;
    const added = match[1] === "-" ? null : Number(match[1]);
    const removed = match[2] === "-" ? null : Number(match[2]);
    const language = detectLanguage(match[3] ?? "")?.name ?? "Other";
    files.push({
      path: match[3] ?? "",
      language,
      added,
      removed,
      churn: added === null || removed === null ? null : added + removed,
      net: added === null || removed === null ? null : added - removed,
      codeDelta: 0,
      commentDelta: 0,
      blankDelta: 0,
    });
  }
  for (const file of files) {
    const [before, after] = await Promise.all([
      blobMetrics(options.cwd, base, file.path),
      blobMetrics(options.cwd, hash, file.path),
    ]);
    file.codeDelta = (after?.code ?? 0) - (before?.code ?? 0);
    file.commentDelta = (after?.comment ?? 0) - (before?.comment ?? 0);
    file.blankDelta = (after?.blank ?? 0) - (before?.blank ?? 0);
  }
  return files.sort((a, b) => (b.churn ?? -1) - (a.churn ?? -1) || a.path.localeCompare(b.path));
}

async function blobMetrics(cwd: string, tree: string, file: string) {
  try {
    const { stdout } = await execFileAsync("git", ["-C", cwd, "show", `${tree}:${file}`], {
      encoding: "buffer",
      maxBuffer: 100 * 1024 * 1024,
    });
    const buffer = Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
    if (buffer.includes(0)) return undefined;
    return metricsForContent(file, buffer.toString("utf8"));
  } catch {
    return undefined;
  }
}

function languageImpacts(
  files: CommitFileChange[],
): CommitLanguageImpact[] {
  const impact = new Map<string, CommitLanguageImpact>();
  const get = (language: string): CommitLanguageImpact => {
    const existing = impact.get(language);
    if (existing) return existing;
    const created = {
      language, files: 0, added: 0, removed: 0, churn: 0, net: 0,
      codeDelta: 0, commentDelta: 0, blankDelta: 0,
    };
    impact.set(language, created);
    return created;
  };

  for (const file of files) {
    const row = get(file.language);
    row.files += 1;
    if (file.added !== null) row.added += file.added;
    if (file.removed !== null) row.removed += file.removed;
    if (file.churn !== null) row.churn += file.churn;
    if (file.net !== null) row.net += file.net;
    row.codeDelta += file.codeDelta;
    row.commentDelta += file.commentDelta;
    row.blankDelta += file.blankDelta;
  }
  return [...impact.values()].sort((a, b) => b.churn - a.churn || Math.abs(b.codeDelta) - Math.abs(a.codeDelta) || a.language.localeCompare(b.language));
}

export async function inspectCommit(
  options: AnalysisOptions,
  ref: string,
): Promise<CommitInspectionResult> {
  const hash = await resolveCommit(options.cwd, ref);
  const metadata = await commitMetadata(options.cwd, hash);
  const comparedParent = metadata.parents[0] ?? null;
  const base = comparedParent ?? await emptyTree(options.cwd);
  const files = await changedFiles(options, base, hash);
  const addedLines = files.reduce((sum, file) => sum + (file.added ?? 0), 0);
  const removedLines = files.reduce((sum, file) => sum + (file.removed ?? 0), 0);
  const warnings: string[] = [];
  if (metadata.parents.length > 1) warnings.push("Merge commit impact is calculated against its first parent.");

  return {
    root: options.cwd,
    generatedAt: new Date().toISOString(),
    ref,
    hash,
    parents: metadata.parents,
    comparedParent,
    author: metadata.author,
    committer: metadata.committer,
    subject: metadata.subject,
    body: metadata.body,
    changedFiles: files.length,
    addedLines,
    removedLines,
    binaryFiles: files.filter((file) => file.added === null || file.removed === null).length,
    churn: addedLines + removedLines,
    netLines: addedLines - removedLines,
    codeDelta: files.reduce((sum, file) => sum + file.codeDelta, 0),
    commentDelta: files.reduce((sum, file) => sum + file.commentDelta, 0),
    blankDelta: files.reduce((sum, file) => sum + file.blankDelta, 0),
    languages: languageImpacts(files),
    files,
    warnings,
  };
}
