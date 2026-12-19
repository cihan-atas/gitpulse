import { open, readFile } from "node:fs/promises";
import path from "node:path";
import { classifyLines } from "./counter.js";
import { detectLanguage } from "./languages.js";
import type { FileMetrics, LanguageMetrics } from "./types.js";

async function isBinary(filePath: string): Promise<boolean> {
  const handle = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(8192);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead).includes(0);
  } finally {
    await handle.close();
  }
}

export async function analyzeFiles(
  cwd: string,
  files: string[],
): Promise<{ files: FileMetrics[]; languages: LanguageMetrics[]; warnings: string[] }> {
  const metrics: FileMetrics[] = [];
  const warnings: string[] = [];

  for (const relativePath of files) {
    const absolutePath = path.join(cwd, relativePath);
    try {
      if (await isBinary(absolutePath)) continue;
      const content = await readFile(absolutePath, "utf8");
      const file = metricsForContent(relativePath, content);
      if (file) metrics.push(file);
    } catch (error) {
      warnings.push(`${relativePath}: ${(error as Error).message}`);
    }
  }

  return { files: metrics, languages: aggregateFileMetrics(metrics), warnings };
}

export function metricsForContent(relativePath: string, content: string): FileMetrics | undefined {
  const language = detectLanguage(relativePath, content.split(/\r?\n/, 1)[0] ?? "");
  if (!language) return undefined;
  const kinds = classifyLines(content, language);
  return {
    path: relativePath,
    language: language.name,
    lines: kinds.length,
    blank: kinds.filter((kind) => kind === "blank").length,
    comment: kinds.filter((kind) => kind === "comment").length,
    code: kinds.filter((kind) => kind === "code").length,
    kinds,
  };
}

export function aggregateFileMetrics(metrics: FileMetrics[]): LanguageMetrics[] {
  const grouped = new Map<string, LanguageMetrics>();
  for (const file of metrics) {
    const row = grouped.get(file.language) ?? {
      language: file.language, files: 0, lines: 0, blank: 0, comment: 0, code: 0,
    };
    row.files += 1;
    row.lines += file.lines;
    row.blank += file.blank;
    row.comment += file.comment;
    row.code += file.code;
    grouped.set(file.language, row);
  }

  return [...grouped.values()].sort((a, b) => b.code - a.code || a.language.localeCompare(b.language));
}
