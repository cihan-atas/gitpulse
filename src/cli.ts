#!/usr/bin/env node
import path from "node:path";
import process from "node:process";
import { stat } from "node:fs/promises";
import { Command } from "commander";
import pc from "picocolors";
import { analyzeFiles } from "./code-analysis.js";
import { inspectCommit } from "./commit-analysis.js";
import { analyzeCommitHistory } from "./commit-history.js";
import { compareCommits } from "./compare.js";
import { loadConfig } from "./config.js";
import { discoverFiles, isGitRepository } from "./discovery.js";
import { analyzeGit } from "./git-analysis.js";
import { detailedHelp } from "./help.js";
import { render, renderCommitHistory, renderCommitInspection, renderComparison } from "./report.js";
import type { AnalysisOptions, AnalysisResult, CommandName, OutputFormat } from "./types.js";

const commands = new Set<CommandName>(["all", "code", "authors", "files", "compare", "commit", "commits"]);
const formats = new Set<OutputFormat>(["table", "json", "md"]);
const shortHelpFooter = `
Hızlı örnekler:
  gitpulse                         Kod ve yazar özeti
  gitpulse code --ext ts,tsx      TypeScript kod özeti
  gitpulse authors                Yazar ve sahiplik analizi
  gitpulse commit HEAD            Seçili commit katkısı
  gitpulse commits --last 10      Son 10 commit analizi
  gitpulse compare HEAD~1 HEAD    İki commit karşılaştırması

Aşırı ayrıntılı yardım ve 100+ örnek için: gitpulse -hh
Türkçe belge: kullanım-kılavuzu.md
`;

function commaList(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function collect(value: string, previous: string[]): string[] {
  return [...previous, value];
}

function positiveInteger(value: string, option: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw new Error(`${option} must be a positive integer.`);
  return parsed;
}

function parseAliases(values: string[]): Record<string, string> {
  const aliases: Record<string, string> = {};
  for (const value of values) {
    const separator = value.indexOf("=");
    if (separator < 1 || separator === value.length - 1) {
      throw new Error(`Invalid alias "${value}". Use from=canonical-name.`);
    }
    aliases[value.slice(0, separator).trim()] = value.slice(separator + 1).trim();
  }
  return aliases;
}

async function main(): Promise<void> {
  const program = new Command();
  const argv = process.argv.map((argument) => argument === "-hh" ? "--help-detailed" : argument);
  program
    .name("gitpulse")
    .usage("[seçenekler] [komut] [referanslar]")
    .description("Kod tabanı ve Git katkı analizi aracı")
    .version("0.1.0", "-V, --version", "sürüm bilgisini göster")
    .argument("[command]", "all, code, authors, files, commit, commits veya compare", "all")
    .argument("[refs...]", "commit/commits/compare için Git referansları")
    .option("-i, --include <globlar>", "virgülle ayrılmış include globları")
    .option("-e, --exclude <globlar>", "virgülle ayrılmış exclude globları")
    .option("--ext <uzantılar>", "virgülle ayrılmış dosya uzantıları")
    .option("--no-ignore", ".gitignore kurallarını uygulama")
    .option("--exclude-generated", "generated ve dependency dosyalarını dışla")
    .option("--include-generated", "generated ve dependency dosyalarını dahil et")
    .option("--since <tarih>", "commit istatistiklerinin başlangıç tarihi")
    .option("--until <tarih>", "commit istatistiklerinin bitiş tarihi")
    .option("--last <sayı>", "commits: son N commit")
    .option("--first <sayı>", "commits: ilk N commit")
    .option("--all", "commits: erişilebilen bütün commitler")
    .option("--all-commits", "commits: --all ile aynı")
    .option("--from <ref>", "commits: dahil başlangıç commit'i")
    .option("--to <ref>", "commits: dahil bitiş commit'i")
    .option("--at <ref>", "commits: first/last/all için geçmiş ucu", "HEAD")
    .option("--top <sayı>", "commits: sıralamalarda gösterilecek sonuç", "5")
    .option("--details", "commits: commit başına dosya detaylarını göster")
    .option("--alias <kaynak=hedef>", "yazar adı/e-postasını ortak adla birleştir", collect, [])
    .option("-f, --format <biçim>", "çıktı biçimi: table, json veya md")
    .option("--cwd <dizin>", "incelenecek çalışma dizini", process.cwd())
    .option("--help-detailed", "çok ayrıntılı yardım ekranını göster (-hh)")
    .helpOption("-h, --help", "kısa yardım ekranını göster")
    .addHelpText("after", shortHelpFooter)
    .showSuggestionAfterError()
    .parse(argv);

  if (program.opts<{ helpDetailed?: boolean }>().helpDetailed) {
    process.stdout.write(`${program.helpInformation()}${detailedHelp}\n`);
    return;
  }

  const rawCommand = program.args[0] ?? "all";
  if (rawCommand === "help") {
    program.outputHelp();
    return;
  }
  if (!commands.has(rawCommand as CommandName)) throw new Error(`Unknown command "${rawCommand}".`);
  const command = rawCommand as CommandName;
  const refs = program.args.slice(1);
  const cli = program.opts<{
    include?: string;
    exclude?: string;
    ext?: string;
    ignore: boolean;
    excludeGenerated?: boolean;
    includeGenerated?: boolean;
    since?: string;
    until?: string;
    last?: string;
    first?: string;
    all?: boolean;
    allCommits?: boolean;
    from?: string;
    to?: string;
    at: string;
    top: string;
    details?: boolean;
    alias: string[];
    format?: string;
    cwd: string;
    helpDetailed?: boolean;
  }>();

  const cwd = path.resolve(cli.cwd);
  let cwdStat;
  try {
    cwdStat = await stat(cwd);
  } catch {
    throw new Error(`Directory does not exist: ${cwd}`);
  }
  if (!cwdStat.isDirectory()) throw new Error(`Path is not a directory: ${cwd}`);
  const config = await loadConfig(cwd);
  const format = (cli.format ?? config.defaultFormat ?? "table") as OutputFormat;
  if (!formats.has(format)) throw new Error(`Unknown format "${format}". Use table, json or md.`);
  if (cli.includeGenerated && cli.excludeGenerated) {
    throw new Error("Use only one of --include-generated and --exclude-generated.");
  }

  const options: AnalysisOptions = {
    cwd,
    command,
    include: cli.include === undefined ? (config.include ?? []) : commaList(cli.include),
    exclude: cli.exclude === undefined ? (config.exclude ?? []) : commaList(cli.exclude),
    extensions: cli.ext === undefined ? (config.extensions ?? []) : commaList(cli.ext),
    respectIgnore: cli.ignore,
    excludeGenerated: cli.includeGenerated ? false : cli.excludeGenerated ? true : (config.excludeGenerated ?? true),
    aliases: { ...(config.aliases ?? {}), ...parseAliases(cli.alias) },
    since: cli.since,
    until: cli.until,
    format,
  };

  const gitRepository = await isGitRepository(cwd);
  if ((command === "authors" || command === "compare" || command === "commit" || command === "commits") && !gitRepository) {
    throw new Error(`${cwd} is not inside a Git repository; ${command} analysis is unavailable.`);
  }
  if (command !== "compare" && command !== "commit" && command !== "commits" && refs.length > 0) {
    throw new Error(`Command "${command}" does not accept commit references.`);
  }
  if (command === "compare") {
    if (refs.length < 1 || refs.length > 2) {
      throw new Error("Usage: gitpulse compare <from-ref> [to-ref]");
    }
    const comparison = await compareCommits(options, refs[0] as string, refs[1] ?? "HEAD");
    process.stdout.write(`${renderComparison(comparison, format)}\n`);
    if (format === "table" && comparison.warnings.length > 0) {
      for (const warning of comparison.warnings) process.stderr.write(`${pc.yellow("warning:")} ${warning}\n`);
    }
    return;
  }
  const historySelectorUsed = cli.last !== undefined
    || cli.first !== undefined
    || Boolean(cli.all)
    || Boolean(cli.allCommits)
    || cli.from !== undefined
    || cli.to !== undefined;
  const multiCommitRequest = command === "commits"
    || (command === "commit" && (historySelectorUsed || refs.length > 1));
  if (multiCommitRequest) {
    const last = cli.last === undefined ? undefined : positiveInteger(cli.last, "--last");
    const first = cli.first === undefined ? undefined : positiveInteger(cli.first, "--first");
    const top = positiveInteger(cli.top, "--top");
    const allCommits = Boolean(cli.all || cli.allCommits);
    if (cli.to && !cli.from) throw new Error("--to requires --from for an inclusive commit range.");
    const modes = [refs.length > 0, last !== undefined, first !== undefined, allCommits, cli.from !== undefined].filter(Boolean).length;
    if (modes > 1) {
      throw new Error("Choose one commit selection: positional refs, --last, --first, --all, or --from/--to.");
    }
    const history = await analyzeCommitHistory(options, {
      refs,
      last: modes === 0 ? 10 : last,
      first,
      all: allCommits,
      from: cli.from,
      to: cli.to,
      at: cli.at,
      details: Boolean(cli.details),
      top,
    });
    process.stdout.write(`${renderCommitHistory(history, format)}\n`);
    if (format === "table" && history.warnings.length > 0) {
      for (const warning of history.warnings) process.stderr.write(`${pc.yellow("warning:")} ${warning}\n`);
    }
    return;
  }
  if (command === "commit") {
    const inspection = await inspectCommit(options, refs[0] ?? "HEAD");
    process.stdout.write(`${renderCommitInspection(inspection, format)}\n`);
    if (format === "table" && inspection.warnings.length > 0) {
      for (const warning of inspection.warnings) process.stderr.write(`${pc.yellow("warning:")} ${warning}\n`);
    }
    return;
  }

  const discovered = await discoverFiles(options, gitRepository);
  const code = await analyzeFiles(cwd, discovered);
  let authors: AnalysisResult["authors"] = [];
  const warnings = [...code.warnings];

  if ((command === "all" || command === "authors") && gitRepository) {
    const git = await analyzeGit(options, code.files);
    authors = git.authors;
    warnings.push(...git.warnings);
  } else if (command === "all" && !gitRepository) {
    warnings.push("Git repository not found; author analysis was skipped.");
  }

  const result: AnalysisResult = {
    root: cwd,
    generatedAt: new Date().toISOString(),
    isGitRepository: gitRepository,
    languages: code.languages,
    files: code.files,
    authors,
    warnings,
  };

  process.stdout.write(`${render(result, command, format)}\n`);
  if (format === "table" && warnings.length > 0) {
    for (const warning of warnings) process.stderr.write(`${pc.yellow("warning:")} ${warning}\n`);
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${pc.red("error:")} ${(error as Error).message}\n`);
  process.exitCode = 1;
});
