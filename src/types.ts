export type OutputFormat = "table" | "json" | "md";
export type CommandName = "all" | "code" | "authors" | "files" | "compare" | "commit" | "commits";
export type LineKind = "blank" | "comment" | "code";

export interface LanguageDefinition {
  name: string;
  extensions?: string[];
  filenames?: string[];
  shebang?: RegExp;
  lineComments: string[];
  blockComments: Array<[string, string]>;
  stringQuotes: string[];
}

export interface FileMetrics {
  path: string;
  language: string;
  lines: number;
  blank: number;
  comment: number;
  code: number;
  kinds: LineKind[];
}

export interface LanguageMetrics {
  language: string;
  files: number;
  lines: number;
  blank: number;
  comment: number;
  code: number;
}

export interface AuthorMetrics {
  author: string;
  commits: number;
  added: number;
  removed: number;
  activeLines: number;
  share: number;
  languageOwnership: LanguageOwnership[];
}

export interface LanguageOwnership {
  language: string;
  activeLines: number;
  share: number;
}

export interface AnalysisResult {
  root: string;
  generatedAt: string;
  isGitRepository: boolean;
  languages: LanguageMetrics[];
  files: FileMetrics[];
  authors: AuthorMetrics[];
  warnings: string[];
}

export interface MetricTotals {
  files: number;
  lines: number;
  blank: number;
  comment: number;
  code: number;
}

export interface LanguageComparison {
  language: string;
  from: MetricTotals;
  to: MetricTotals;
  delta: MetricTotals;
}

export interface ComparisonResult {
  root: string;
  generatedAt: string;
  from: string;
  to: string;
  changedFiles: number;
  addedLines: number;
  removedLines: number;
  languages: LanguageComparison[];
  total: LanguageComparison;
  warnings: string[];
}

export interface CommitFileChange {
  path: string;
  language: string;
  added: number | null;
  removed: number | null;
  churn: number | null;
  net: number | null;
  codeDelta: number;
  commentDelta: number;
  blankDelta: number;
}

export interface CommitLanguageImpact {
  language: string;
  files: number;
  added: number;
  removed: number;
  churn: number;
  net: number;
  codeDelta: number;
  commentDelta: number;
  blankDelta: number;
}

export interface CommitInspectionResult {
  root: string;
  generatedAt: string;
  ref: string;
  hash: string;
  parents: string[];
  comparedParent: string | null;
  author: { name: string; email: string; date: string };
  committer: { name: string; email: string; date: string };
  subject: string;
  body: string;
  changedFiles: number;
  addedLines: number;
  removedLines: number;
  binaryFiles: number;
  churn: number;
  netLines: number;
  codeDelta: number;
  commentDelta: number;
  blankDelta: number;
  languages: CommitLanguageImpact[];
  files: CommitFileChange[];
  warnings: string[];
}

export interface CommitHistoryAuthor {
  author: string;
  email: string;
  commits: number;
  changedFiles: number;
  added: number;
  removed: number;
  churn: number;
  net: number;
  codeDelta: number;
}

export interface CommitRankingEntry {
  hash: string;
  date: string;
  author: string;
  email: string;
  subject: string;
  changedFiles: number;
  added: number;
  removed: number;
  churn: number;
  net: number;
  codeDelta: number;
}

export interface CommitHistoryResult {
  root: string;
  generatedAt: string;
  selection: string;
  details: boolean;
  summary: {
    commits: number;
    contributors: number;
    changedFileTouches: number;
    uniqueFiles: number;
    added: number;
    removed: number;
    churn: number;
    net: number;
    codeDelta: number;
    commentDelta: number;
    blankDelta: number;
  };
  authors: CommitHistoryAuthor[];
  languages: CommitLanguageImpact[];
  rankings: {
    mostAdded: CommitRankingEntry[];
    mostRemoved: CommitRankingEntry[];
    highestChurn: CommitRankingEntry[];
    mostFilesChanged: CommitRankingEntry[];
    largestCodeGrowth: CommitRankingEntry[];
    largestCodeReduction: CommitRankingEntry[];
  };
  commits: CommitInspectionResult[];
  warnings: string[];
}

export interface GitPulseConfig {
  include?: string[];
  exclude?: string[];
  extensions?: string[];
  excludeGenerated?: boolean;
  aliases?: Record<string, string>;
  defaultFormat?: OutputFormat;
}

export interface AnalysisOptions {
  cwd: string;
  command: CommandName;
  include: string[];
  exclude: string[];
  extensions: string[];
  respectIgnore: boolean;
  excludeGenerated: boolean;
  aliases: Record<string, string>;
  since?: string;
  until?: string;
  format: OutputFormat;
}
