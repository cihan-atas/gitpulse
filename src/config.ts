import { readFile } from "node:fs/promises";
import path from "node:path";
import type { GitPulseConfig, OutputFormat } from "./types.js";

const formats = new Set<OutputFormat>(["table", "json", "md"]);

function stringArray(value: unknown, field: string): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`Configuration field "${field}" must be an array of strings.`);
  }
  return value;
}

export async function loadConfig(cwd: string): Promise<GitPulseConfig> {
  const configPath = path.join(cwd, ".gitpulserc.json");
  let raw: string;
  try {
    raw = await readFile(configPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    throw new Error(`Invalid JSON in ${configPath}: ${(error as Error).message}`);
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Configuration in ${configPath} must be a JSON object.`);
  }

  const source = value as Record<string, unknown>;
  const defaultFormat = source.defaultFormat;
  if (defaultFormat !== undefined && (typeof defaultFormat !== "string" || !formats.has(defaultFormat as OutputFormat))) {
    throw new Error('Configuration field "defaultFormat" must be table, json or md.');
  }
  if (source.excludeGenerated !== undefined && typeof source.excludeGenerated !== "boolean") {
    throw new Error('Configuration field "excludeGenerated" must be a boolean.');
  }
  if (source.aliases !== undefined && (!source.aliases || typeof source.aliases !== "object" || Array.isArray(source.aliases))) {
    throw new Error('Configuration field "aliases" must be an object.');
  }

  const aliases = source.aliases as Record<string, unknown> | undefined;
  if (aliases && Object.values(aliases).some((alias) => typeof alias !== "string")) {
    throw new Error('Every value in configuration field "aliases" must be a string.');
  }

  return {
    include: stringArray(source.include, "include"),
    exclude: stringArray(source.exclude, "exclude"),
    extensions: stringArray(source.extensions ?? source.ext, "extensions"),
    excludeGenerated: source.excludeGenerated as boolean | undefined,
    aliases: aliases as Record<string, string> | undefined,
    defaultFormat: defaultFormat as OutputFormat | undefined,
  };
}
