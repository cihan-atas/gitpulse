import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { analyzeFiles } from "../src/code-analysis.js";
import { inspectCommit } from "../src/commit-analysis.js";
import { analyzeCommitHistory } from "../src/commit-history.js";
import { compareCommits, resolveCommit } from "../src/compare.js";
import { discoverFiles } from "../src/discovery.js";
import { analyzeGit } from "../src/git-analysis.js";
import { renderCommitHistory } from "../src/report.js";
import type { AnalysisOptions } from "../src/types.js";

const execFileAsync = promisify(execFile);

async function git(cwd: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", ["-C", cwd, ...args], { encoding: "utf8" });
  return stdout.trim();
}

test("combines commit history with current code ownership", async () => {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "gitpulse-git-"));
  try {
    await git(cwd, ["init", "--quiet"]);
    const sourcePath = path.join(cwd, "main.ts");
    await writeFile(sourcePath, "// heading\nconst one = 1;\nconst two = 2;\n");
    await git(cwd, ["add", "main.ts"]);
    await git(cwd, ["-c", "user.name=Alice", "-c", "user.email=alice@example.com", "commit", "--quiet", "-m", "initial"]);
    const fromCommit = await git(cwd, ["rev-parse", "HEAD"]);

    await writeFile(sourcePath, "// heading\nconst one = 1;\nconst two = 22;\nconst three = 3;\n");
    await git(cwd, ["add", "main.ts"]);
    await git(cwd, ["-c", "user.name=Bob", "-c", "user.email=bob@example.com", "commit", "--quiet", "-m", "update"]);
    const toCommit = await git(cwd, ["rev-parse", "HEAD"]);
    assert.equal(await resolveCommit(cwd, "1"), toCommit);
    assert.equal(await resolveCommit(cwd, "2"), fromCommit);
    await assert.rejects(() => resolveCommit(cwd, "3"), /has 2 commits.*1 = HEAD/);

    const options: AnalysisOptions = {
      cwd,
      command: "authors",
      include: [],
      exclude: [],
      extensions: [],
      respectIgnore: true,
      excludeGenerated: true,
      aliases: { "bob@example.com": "Robert" },
      format: "json",
    };
    const discovered = await discoverFiles(options, true);
    const code = await analyzeFiles(cwd, discovered);
    const result = await analyzeGit(options, code.files);

    assert.deepEqual(result.warnings, []);
    assert.deepEqual(
      result.authors.map(({ share: _share, ...author }) => author),
      [
        {
          author: "Robert",
          commits: 1,
          added: 2,
          removed: 1,
          activeLines: 2,
          languageOwnership: [{ language: "TypeScript", activeLines: 2, share: (2 / 3) * 100 }],
        },
        {
          author: "Alice",
          commits: 1,
          added: 3,
          removed: 0,
          activeLines: 1,
          languageOwnership: [{ language: "TypeScript", activeLines: 1, share: (1 / 3) * 100 }],
        },
      ],
    );
    assert.ok(Math.abs((result.authors[0]?.share ?? 0) - 200 / 3) < 1e-10);
    assert.ok(Math.abs((result.authors[1]?.share ?? 0) - 100 / 3) < 1e-10);

    const comparison = await compareCommits(options, fromCommit, toCommit);
    assert.equal(comparison.changedFiles, 1);
    assert.equal(comparison.addedLines, 2);
    assert.equal(comparison.removedLines, 1);
    assert.deepEqual(comparison.languages, [{
      language: "TypeScript",
      from: { files: 1, lines: 3, blank: 0, comment: 1, code: 2 },
      to: { files: 1, lines: 4, blank: 0, comment: 1, code: 3 },
      delta: { files: 0, lines: 1, blank: 0, comment: 0, code: 1 },
    }]);
    assert.deepEqual(comparison.total, {
      language: "Total",
      from: { files: 1, lines: 3, blank: 0, comment: 1, code: 2 },
      to: { files: 1, lines: 4, blank: 0, comment: 1, code: 3 },
      delta: { files: 0, lines: 1, blank: 0, comment: 0, code: 1 },
    });

    const inspection = await inspectCommit(options, toCommit);
    assert.equal(inspection.author.name, "Bob");
    assert.equal(inspection.author.email, "bob@example.com");
    assert.equal(inspection.subject, "update");
    assert.equal(inspection.comparedParent, fromCommit);
    assert.equal(inspection.changedFiles, 1);
    assert.equal(inspection.addedLines, 2);
    assert.equal(inspection.removedLines, 1);
    assert.equal(inspection.churn, 3);
    assert.equal(inspection.netLines, 1);
    assert.equal(inspection.codeDelta, 1);
    assert.equal(inspection.commentDelta, 0);
    assert.deepEqual(inspection.languages, [{
      language: "TypeScript",
      files: 1,
      added: 2,
      removed: 1,
      churn: 3,
      net: 1,
      codeDelta: 1,
      commentDelta: 0,
      blankDelta: 0,
    }]);
    assert.deepEqual(inspection.files, [{
      path: "main.ts",
      language: "TypeScript",
      added: 2,
      removed: 1,
      churn: 3,
      net: 1,
      codeDelta: 1,
      commentDelta: 0,
      blankDelta: 0,
    }]);

    const rootInspection = await inspectCommit(options, fromCommit);
    assert.equal(rootInspection.comparedParent, null);
    assert.equal(rootInspection.addedLines, 3);
    assert.equal(rootInspection.removedLines, 0);
    assert.equal(rootInspection.codeDelta, 2);
    assert.equal(rootInspection.commentDelta, 1);

    const history = await analyzeCommitHistory(options, {
      refs: [],
      last: 2,
      all: false,
      at: "HEAD",
      details: false,
      top: 1,
    });
    assert.deepEqual(history.commits.map((commit) => commit.hash), [toCommit, fromCommit]);
    assert.deepEqual(history.summary, {
      commits: 2,
      contributors: 2,
      changedFileTouches: 2,
      uniqueFiles: 1,
      added: 5,
      removed: 1,
      churn: 6,
      net: 4,
      codeDelta: 3,
      commentDelta: 1,
      blankDelta: 0,
    });
    assert.equal(history.rankings.mostAdded[0]?.hash, fromCommit);
    assert.equal(history.rankings.mostAdded[0]?.added, 3);
    assert.equal(history.rankings.mostRemoved[0]?.hash, toCommit);
    assert.equal(history.rankings.mostRemoved[0]?.removed, 1);
    assert.equal(history.rankings.largestCodeGrowth[0]?.hash, fromCommit);
    assert.deepEqual(history.rankings.largestCodeReduction, []);
    assert.equal(history.authors.length, 2);
    assert.equal(history.authors.some((author) => author.author === "Robert"), true);
    assert.match(renderCommitHistory(history, "table"), /Most additions/);
    assert.match(renderCommitHistory(history, "md"), /Commit rankings/);
    assert.equal(JSON.parse(renderCommitHistory(history, "json")).summary.commits, 2);

    const range = await analyzeCommitHistory(options, {
      refs: [],
      all: false,
      from: fromCommit,
      to: toCommit,
      at: "HEAD",
      details: true,
      top: 2,
    });
    assert.deepEqual(range.commits.map((commit) => commit.hash), [fromCommit, toCommit]);
    assert.equal(range.details, true);

    const first = await analyzeCommitHistory(options, {
      refs: [], first: 1, all: false, at: "HEAD", details: false, top: 5,
    });
    assert.deepEqual(first.commits.map((commit) => commit.hash), [fromCommit]);

    const all = await analyzeCommitHistory(options, {
      refs: [], all: true, at: "HEAD", details: false, top: 5,
    });
    assert.deepEqual(all.commits.map((commit) => commit.hash), [fromCommit, toCommit]);

    const selected = await analyzeCommitHistory(options, {
      refs: [toCommit, fromCommit], all: false, at: "HEAD", details: false, top: 5,
    });
    assert.deepEqual(selected.commits.map((commit) => commit.hash), [toCommit, fromCommit]);

    const cliPath = path.resolve("src/cli.ts");
    const { stdout: cliOutput } = await execFileAsync(process.execPath, [
      "--import", "tsx", cliPath, "commits", "--last", "2", "--top", "1",
      "--cwd", cwd, "--format", "json",
    ], { encoding: "utf8" });
    const cliResult = JSON.parse(cliOutput);
    assert.equal(cliResult.summary.commits, 2);
    assert.equal(cliResult.rankings.mostAdded.length, 1);
    assert.equal(cliResult.rankings.mostAdded[0].hash, fromCommit);

    const { stdout: singularHistoryOutput } = await execFileAsync(process.execPath, [
      "--import", "tsx", cliPath, "commit", "--last", "2", "--top", "1",
      "--cwd", cwd, "--format", "json",
    ], { encoding: "utf8" });
    const singularHistory = JSON.parse(singularHistoryOutput);
    assert.equal(singularHistory.summary.commits, 2);
    assert.equal(singularHistory.selection, history.selection);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
