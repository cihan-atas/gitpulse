import Table from "cli-table3";
import pc from "picocolors";
import type {
  AnalysisResult,
  AuthorMetrics,
  CommandName,
  CommitHistoryResult,
  CommitInspectionResult,
  CommitRankingEntry,
  ComparisonResult,
  FileMetrics,
  LanguageComparison,
  LanguageMetrics,
  OutputFormat,
} from "./types.js";

const number = new Intl.NumberFormat("en-US");

function totalLanguages(rows: LanguageMetrics[]): LanguageMetrics {
  return rows.reduce<LanguageMetrics>((total, row) => ({
    language: "Total",
    files: total.files + row.files,
    lines: total.lines + row.lines,
    blank: total.blank + row.blank,
    comment: total.comment + row.comment,
    code: total.code + row.code,
  }), { language: "Total", files: 0, lines: 0, blank: 0, comment: 0, code: 0 });
}

function languageTable(rows: LanguageMetrics[]): string {
  const table = new Table({
    head: ["Language", "Files", "Lines", "Blank", "Comment", "Code"].map(pc.cyan),
    colAligns: ["left", "right", "right", "right", "right", "right"],
  });
  for (const row of [...rows, totalLanguages(rows)]) {
    table.push([row.language, ...[row.files, row.lines, row.blank, row.comment, row.code].map((value) => number.format(value))]);
  }
  return table.toString();
}

function authorTable(rows: AuthorMetrics[]): string {
  const table = new Table({
    head: ["Author", "Commits", "Added", "Removed", "Active code", "Share", "Language ownership"].map(pc.cyan),
    colAligns: ["left", "right", "right", "right", "right", "right", "left"],
    wordWrap: true,
  });
  for (const row of rows) {
    table.push([
      row.author,
      number.format(row.commits),
      number.format(row.added),
      number.format(row.removed),
      number.format(row.activeLines),
      `${row.share.toFixed(1)}%`,
      row.languageOwnership
        .map((item) => `${item.language}: ${number.format(item.activeLines)} (${item.share.toFixed(1)}%)`)
        .join(", "),
    ]);
  }
  return table.toString();
}

function fileTable(rows: FileMetrics[]): string {
  const table = new Table({
    head: ["File", "Language", "Lines", "Blank", "Comment", "Code"].map(pc.cyan),
    colAligns: ["left", "left", "right", "right", "right", "right"],
    wordWrap: true,
  });
  for (const row of rows) {
    table.push([row.path, row.language, ...[row.lines, row.blank, row.comment, row.code].map((value) => number.format(value))]);
  }
  return table.toString();
}

function markdownTable(headers: string[], rows: Array<Array<string | number>>): string {
  const escape = (value: string | number) => String(value).replace(/\|/g, "\\|");
  return [
    `| ${headers.map(escape).join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.map(escape).join(" | ")} |`),
  ].join("\n");
}

function markdown(result: AnalysisResult, command: CommandName): string {
  const sections: string[] = [];
  if (command === "all" || command === "code") {
    const rows = [...result.languages, totalLanguages(result.languages)];
    sections.push("## Code", markdownTable(
      ["Language", "Files", "Lines", "Blank", "Comment", "Code"],
      rows.map((row) => [row.language, row.files, row.lines, row.blank, row.comment, row.code]),
    ));
  }
  if (command === "all" || command === "authors") {
    sections.push("## Authors", markdownTable(
      ["Author", "Commits", "Added", "Removed", "Active code", "Share", "Language ownership"],
      result.authors.map((row) => [
        row.author,
        row.commits,
        row.added,
        row.removed,
        row.activeLines,
        `${row.share.toFixed(1)}%`,
        row.languageOwnership.map((item) => `${item.language}: ${item.activeLines} (${item.share.toFixed(1)}%)`).join(", "),
      ]),
    ));
  }
  if (command === "files") {
    sections.push("## Files", markdownTable(
      ["File", "Language", "Lines", "Blank", "Comment", "Code"],
      result.files.map((row) => [row.path, row.language, row.lines, row.blank, row.comment, row.code]),
    ));
  }
  if (result.warnings.length > 0) {
    sections.push("## Warnings", result.warnings.map((warning) => `- ${warning}`).join("\n"));
  }
  return sections.join("\n\n");
}

function jsonResult(result: AnalysisResult, command: CommandName): unknown {
  const base = { root: result.root, generatedAt: result.generatedAt, isGitRepository: result.isGitRepository };
  if (command === "code") return { ...base, languages: result.languages, warnings: result.warnings };
  if (command === "authors") return { ...base, authors: result.authors, warnings: result.warnings };
  if (command === "files") {
    return { ...base, files: result.files.map(({ kinds: _kinds, ...file }) => file), warnings: result.warnings };
  }
  return { ...base, languages: result.languages, authors: result.authors, warnings: result.warnings };
}

export function render(result: AnalysisResult, command: CommandName, format: OutputFormat): string {
  if (format === "json") return JSON.stringify(jsonResult(result, command), null, 2);
  if (format === "md") return markdown(result, command);

  const sections: string[] = [];
  if (command === "all" || command === "code") sections.push(pc.bold("Code"), languageTable(result.languages));
  if (command === "all" || command === "authors") sections.push(pc.bold("Authors"), authorTable(result.authors));
  if (command === "files") sections.push(pc.bold("Files"), fileTable(result.files));
  return sections.join("\n");
}

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${number.format(value)}`;
}

function comparisonRows(result: ComparisonResult): LanguageComparison[] {
  return [...result.languages, result.total];
}

export function renderComparison(result: ComparisonResult, format: OutputFormat): string {
  if (format === "json") return JSON.stringify(result, null, 2);

  if (format === "md") {
    const summary = [
      `- From: \`${result.from}\``,
      `- To: \`${result.to}\``,
      `- Changed files: ${result.changedFiles}`,
      `- Diff lines: +${result.addedLines} / -${result.removedLines}`,
    ].join("\n");
    const metrics = markdownTable(
      ["Language", "Files from", "Files to", "Files Δ", "Code from", "Code to", "Code Δ", "Comment Δ", "Blank Δ"],
      comparisonRows(result).map((row) => [
        row.language,
        row.from.files,
        row.to.files,
        signed(row.delta.files),
        row.from.code,
        row.to.code,
        signed(row.delta.code),
        signed(row.delta.comment),
        signed(row.delta.blank),
      ]),
    );
    const warnings = result.warnings.length > 0
      ? `\n\n## Warnings\n\n${result.warnings.map((warning) => `- ${warning}`).join("\n")}`
      : "";
    return `## Commit comparison\n\n${summary}\n\n${metrics}${warnings}`;
  }

  const table = new Table({
    head: ["Language", "Files before", "Files after", "Files Δ", "Code before", "Code after", "Code Δ", "Comment Δ", "Blank Δ"].map(pc.cyan),
    colAligns: ["left", "right", "right", "right", "right", "right", "right", "right", "right"],
  });
  for (const row of comparisonRows(result)) {
    table.push([
      row.language,
      number.format(row.from.files),
      number.format(row.to.files),
      signed(row.delta.files),
      number.format(row.from.code),
      number.format(row.to.code),
      signed(row.delta.code),
      signed(row.delta.comment),
      signed(row.delta.blank),
    ]);
  }
  return [
    pc.bold("Commit comparison"),
    `${result.from} → ${result.to}`,
    `Changed files: ${number.format(result.changedFiles)}  Diff: +${number.format(result.addedLines)} / -${number.format(result.removedLines)}`,
    table.toString(),
  ].join("\n");
}

export function renderCommitInspection(result: CommitInspectionResult, format: OutputFormat): string {
  if (format === "json") return JSON.stringify(result, null, 2);

  const parentText = result.comparedParent ?? "Root commit (empty tree)";
  if (format === "md") {
    const metadata = [
      `- Commit: \`${result.hash}\``,
      `- Reference: \`${result.ref}\``,
      `- Author: ${result.author.name} <${result.author.email}>`,
      `- Author date: ${result.author.date}`,
      `- Committer: ${result.committer.name} <${result.committer.email}>`,
      `- Committer date: ${result.committer.date}`,
      `- Compared parent: \`${parentText}\``,
      `- Subject: ${result.subject}`,
    ].join("\n");
    const summary = markdownTable(
      ["Changed files", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ", "Binary files"],
      [[
        result.changedFiles,
        result.addedLines,
        result.removedLines,
        result.churn,
        signed(result.netLines),
        signed(result.codeDelta),
        signed(result.commentDelta),
        signed(result.blankDelta),
        result.binaryFiles,
      ]],
    );
    const languages = markdownTable(
      ["Language", "Files", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ"],
      result.languages.map((row) => [
        row.language, row.files, row.added, row.removed, row.churn, signed(row.net),
        signed(row.codeDelta), signed(row.commentDelta), signed(row.blankDelta),
      ]),
    );
    const files = markdownTable(
      ["File", "Language", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ"],
      result.files.map((file) => [
        file.path,
        file.language,
        file.added ?? "binary",
        file.removed ?? "binary",
        file.churn ?? "binary",
        file.net === null ? "binary" : signed(file.net),
        signed(file.codeDelta),
        signed(file.commentDelta),
        signed(file.blankDelta),
      ]),
    );
    const body = result.body ? `\n\n### Message body\n\n${result.body}` : "";
    const warnings = result.warnings.length > 0
      ? `\n\n### Warnings\n\n${result.warnings.map((warning) => `- ${warning}`).join("\n")}`
      : "";
    return `## Commit inspection\n\n${metadata}${body}\n\n### Contribution summary\n\n${summary}\n\n### Language impact\n\n${languages}\n\n### Changed files\n\n${files}${warnings}`;
  }

  const summary = new Table({ colWidths: [22, 80], wordWrap: true });
  summary.push(
    [pc.cyan("Commit"), result.hash],
    [pc.cyan("Reference"), result.ref],
    [pc.cyan("Author"), `${result.author.name} <${result.author.email}>`],
    [pc.cyan("Author date"), result.author.date],
    [pc.cyan("Committer"), `${result.committer.name} <${result.committer.email}>`],
    [pc.cyan("Committer date"), result.committer.date],
    [pc.cyan("Compared parent"), parentText],
    [pc.cyan("Subject"), result.subject],
  );
  if (result.body) summary.push([pc.cyan("Message body"), result.body]);

  const contribution = new Table({
    head: ["Files", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ", "Binary"].map(pc.cyan),
    colAligns: ["right", "right", "right", "right", "right", "right", "right", "right", "right"],
  });
  contribution.push([
    number.format(result.changedFiles),
    number.format(result.addedLines),
    number.format(result.removedLines),
    number.format(result.churn),
    signed(result.netLines),
    signed(result.codeDelta),
    signed(result.commentDelta),
    signed(result.blankDelta),
    number.format(result.binaryFiles),
  ]);

  const languages = new Table({
    head: ["Language", "Files", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ"].map(pc.cyan),
    colAligns: ["left", "right", "right", "right", "right", "right", "right", "right", "right"],
  });
  for (const row of result.languages) {
    languages.push([
      row.language,
      number.format(row.files),
      number.format(row.added),
      number.format(row.removed),
      number.format(row.churn),
      signed(row.net),
      signed(row.codeDelta),
      signed(row.commentDelta),
      signed(row.blankDelta),
    ]);
  }

  const files = new Table({
    head: ["File", "Language", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ"].map(pc.cyan),
    colAligns: ["left", "left", "right", "right", "right", "right", "right", "right", "right"],
    wordWrap: true,
  });
  for (const file of result.files) {
    files.push([
      file.path,
      file.language,
      file.added === null ? "binary" : number.format(file.added),
      file.removed === null ? "binary" : number.format(file.removed),
      file.churn === null ? "binary" : number.format(file.churn),
      file.net === null ? "binary" : signed(file.net),
      signed(file.codeDelta),
      signed(file.commentDelta),
      signed(file.blankDelta),
    ]);
  }

  return [
    pc.bold("Commit inspection"),
    summary.toString(),
    pc.bold("Contribution summary"),
    contribution.toString(),
    pc.bold("Language impact"),
    languages.toString(),
    pc.bold("Changed files"),
    files.toString(),
  ].join("\n");
}

function rankingMarkdown(title: string, rows: CommitRankingEntry[]): string {
  return `### ${title}\n\n${markdownTable(
    ["Commit", "Date", "Author", "Subject", "Files", "Added", "Removed", "Churn", "Net", "Code Δ"],
    rows.map((row) => [
      row.hash.slice(0, 12), row.date.slice(0, 10), row.author, row.subject,
      row.changedFiles, row.added, row.removed, row.churn, signed(row.net), signed(row.codeDelta),
    ]),
  )}`;
}

function rankingTable(title: string, rows: CommitRankingEntry[]): string {
  const table = new Table({
    head: ["Commit", "Date", "Author", "Subject", "Files", "Added", "Removed", "Churn", "Net", "Code Δ"].map(pc.cyan),
    colAligns: ["left", "left", "left", "left", "right", "right", "right", "right", "right", "right"],
    wordWrap: true,
  });
  for (const row of rows) {
    table.push([
      row.hash.slice(0, 12), row.date.slice(0, 10), row.author, row.subject,
      number.format(row.changedFiles), number.format(row.added), number.format(row.removed),
      number.format(row.churn), signed(row.net), signed(row.codeDelta),
    ]);
  }
  return `${pc.bold(title)}\n${table.toString()}`;
}

export function renderCommitHistory(result: CommitHistoryResult, format: OutputFormat): string {
  if (format === "json") return JSON.stringify(result, null, 2);

  const rankingGroups: Array<[string, CommitRankingEntry[]]> = [
    ["Most additions", result.rankings.mostAdded],
    ["Most removals", result.rankings.mostRemoved],
    ["Highest churn", result.rankings.highestChurn],
    ["Most files changed", result.rankings.mostFilesChanged],
    ["Largest code growth", result.rankings.largestCodeGrowth],
    ["Largest code reduction", result.rankings.largestCodeReduction],
  ];

  if (format === "md") {
    const summary = markdownTable(
      ["Commits", "Contributors", "File touches", "Unique files", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ"],
      [[
        result.summary.commits, result.summary.contributors, result.summary.changedFileTouches,
        result.summary.uniqueFiles, result.summary.added, result.summary.removed, result.summary.churn,
        signed(result.summary.net), signed(result.summary.codeDelta), signed(result.summary.commentDelta),
        signed(result.summary.blankDelta),
      ]],
    );
    const authors = markdownTable(
      ["Author", "Email", "Commits", "File touches", "Added", "Removed", "Churn", "Net", "Code Δ"],
      result.authors.map((row) => [
        row.author, row.email, row.commits, row.changedFiles, row.added, row.removed,
        row.churn, signed(row.net), signed(row.codeDelta),
      ]),
    );
    const languages = markdownTable(
      ["Language", "File touches", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ"],
      result.languages.map((row) => [
        row.language, row.files, row.added, row.removed, row.churn, signed(row.net),
        signed(row.codeDelta), signed(row.commentDelta), signed(row.blankDelta),
      ]),
    );
    const commits = markdownTable(
      ["Commit", "Date", "Author", "Subject", "Files", "Added", "Removed", "Churn", "Net", "Code Δ"],
      result.commits.map((commit) => [
        commit.hash.slice(0, 12), commit.author.date.slice(0, 10), commit.author.name, commit.subject,
        commit.changedFiles, commit.addedLines, commit.removedLines, commit.churn,
        signed(commit.netLines), signed(commit.codeDelta),
      ]),
    );
    const rankings = rankingGroups.map(([title, rows]) => rankingMarkdown(title, rows)).join("\n\n");
    const details = result.details
      ? result.commits.map((commit) => {
        const files = markdownTable(
          ["File", "Language", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ"],
          commit.files.map((file) => [
            file.path, file.language, file.added ?? "binary", file.removed ?? "binary",
            file.churn ?? "binary", file.net === null ? "binary" : signed(file.net),
            signed(file.codeDelta), signed(file.commentDelta), signed(file.blankDelta),
          ]),
        );
        return `### ${commit.hash.slice(0, 12)} — ${commit.subject}\n\n${files}`;
      }).join("\n\n")
      : "";
    const warnings = result.warnings.length > 0
      ? `\n\n## Warnings\n\n${result.warnings.map((warning) => `- ${warning}`).join("\n")}`
      : "";
    return [
      "# Commit history analysis",
      `Selection: ${result.selection}`,
      "## Totals", summary,
      "## Contributors", authors,
      "## Language impact", languages,
      "## Commit rankings", rankings,
      "## Commits", commits,
      result.details ? "## Per-commit file details" : "",
      details,
    ].filter(Boolean).join("\n\n") + warnings;
  }

  const summary = new Table({
    head: ["Commits", "Contributors", "File touches", "Unique files", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ"].map(pc.cyan),
    colAligns: ["right", "right", "right", "right", "right", "right", "right", "right", "right", "right", "right"],
  });
  summary.push([
    number.format(result.summary.commits), number.format(result.summary.contributors),
    number.format(result.summary.changedFileTouches), number.format(result.summary.uniqueFiles),
    number.format(result.summary.added), number.format(result.summary.removed), number.format(result.summary.churn),
    signed(result.summary.net), signed(result.summary.codeDelta), signed(result.summary.commentDelta), signed(result.summary.blankDelta),
  ]);

  const authors = new Table({
    head: ["Author", "Email", "Commits", "File touches", "Added", "Removed", "Churn", "Net", "Code Δ"].map(pc.cyan),
    colAligns: ["left", "left", "right", "right", "right", "right", "right", "right", "right"],
  });
  for (const row of result.authors) {
    authors.push([
      row.author, row.email, number.format(row.commits), number.format(row.changedFiles),
      number.format(row.added), number.format(row.removed), number.format(row.churn), signed(row.net), signed(row.codeDelta),
    ]);
  }

  const languages = new Table({
    head: ["Language", "File touches", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ"].map(pc.cyan),
    colAligns: ["left", "right", "right", "right", "right", "right", "right", "right", "right"],
  });
  for (const row of result.languages) {
    languages.push([
      row.language, number.format(row.files), number.format(row.added), number.format(row.removed),
      number.format(row.churn), signed(row.net), signed(row.codeDelta), signed(row.commentDelta), signed(row.blankDelta),
    ]);
  }

  const commits = new Table({
    head: ["Commit", "Date", "Author", "Subject", "Files", "Added", "Removed", "Churn", "Net", "Code Δ"].map(pc.cyan),
    colAligns: ["left", "left", "left", "left", "right", "right", "right", "right", "right", "right"],
    wordWrap: true,
  });
  for (const commit of result.commits) {
    commits.push([
      commit.hash.slice(0, 12), commit.author.date.slice(0, 10), commit.author.name, commit.subject,
      number.format(commit.changedFiles), number.format(commit.addedLines), number.format(commit.removedLines),
      number.format(commit.churn), signed(commit.netLines), signed(commit.codeDelta),
    ]);
  }

  const sections = [
    pc.bold("Commit history analysis"),
    result.selection,
    pc.bold("Totals"), summary.toString(),
    pc.bold("Contributors"), authors.toString(),
    pc.bold("Language impact"), languages.toString(),
    pc.bold("Commit rankings"),
    ...rankingGroups.map(([title, rows]) => rankingTable(title, rows)),
    pc.bold("Commits"), commits.toString(),
  ];
  if (result.details) {
    sections.push(pc.bold("Per-commit file details"));
    for (const commit of result.commits) {
      const fileTable = new Table({
        head: ["File", "Language", "Added", "Removed", "Churn", "Net", "Code Δ", "Comment Δ", "Blank Δ"].map(pc.cyan),
        colAligns: ["left", "left", "right", "right", "right", "right", "right", "right", "right"],
        wordWrap: true,
      });
      for (const file of commit.files) {
        fileTable.push([
          file.path, file.language, file.added ?? "binary", file.removed ?? "binary",
          file.churn ?? "binary", file.net === null ? "binary" : signed(file.net),
          signed(file.codeDelta), signed(file.commentDelta), signed(file.blankDelta),
        ]);
      }
      sections.push(`${pc.bold(commit.hash.slice(0, 12))} ${commit.subject}`, fileTable.toString());
    }
  }
  return sections.join("\n");
}
