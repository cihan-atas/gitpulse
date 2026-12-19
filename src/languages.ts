import path from "node:path";
import type { LanguageDefinition } from "./types.js";

const cStyleBlocks: Array<[string, string]> = [["/*", "*/"]];

export const languages: LanguageDefinition[] = [
  { name: "TypeScript", extensions: ["ts", "mts", "cts"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\"", "`"] },
  { name: "TSX", extensions: ["tsx"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\"", "`"] },
  { name: "JavaScript", extensions: ["js", "mjs", "cjs"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\"", "`"] },
  { name: "JSX", extensions: ["jsx"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\"", "`"] },
  { name: "Python", extensions: ["py", "pyw"], shebang: /python(?:3)?\b/, lineComments: ["#"], blockComments: [], stringQuotes: ["'", "\""] },
  { name: "Go", extensions: ["go"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\"", "`"] },
  { name: "Rust", extensions: ["rs"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "C", extensions: ["c", "h"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "C++", extensions: ["cc", "cpp", "cxx", "hpp", "hh", "hxx"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "C#", extensions: ["cs"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "Java", extensions: ["java"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "Kotlin", extensions: ["kt", "kts"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "Swift", extensions: ["swift"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "PHP", extensions: ["php"], shebang: /php\b/, lineComments: ["//", "#"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "Ruby", extensions: ["rb"], shebang: /ruby\b/, lineComments: ["#"], blockComments: [], stringQuotes: ["'", "\""] },
  { name: "Shell", extensions: ["sh", "bash", "zsh", "fish"], shebang: /(?:ba|z|fi)?sh\b/, lineComments: ["#"], blockComments: [], stringQuotes: ["'", "\""] },
  { name: "SQL", extensions: ["sql"], lineComments: ["--"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "HTML", extensions: ["html", "htm"], lineComments: [], blockComments: [["<!--", "-->"]], stringQuotes: ["'", "\""] },
  { name: "Vue", extensions: ["vue"], lineComments: ["//"], blockComments: [["<!--", "-->"], ...cStyleBlocks], stringQuotes: ["'", "\"", "`"] },
  { name: "Svelte", extensions: ["svelte"], lineComments: ["//"], blockComments: [["<!--", "-->"], ...cStyleBlocks], stringQuotes: ["'", "\"", "`"] },
  { name: "CSS", extensions: ["css"], lineComments: [], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "SCSS", extensions: ["scss", "sass"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "Less", extensions: ["less"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "JSON", extensions: ["json", "jsonl"], lineComments: [], blockComments: [], stringQuotes: ["\""] },
  { name: "YAML", extensions: ["yaml", "yml"], lineComments: ["#"], blockComments: [], stringQuotes: ["'", "\""] },
  { name: "TOML", extensions: ["toml"], lineComments: ["#"], blockComments: [], stringQuotes: ["'", "\""] },
  { name: "XML", extensions: ["xml", "svg"], lineComments: [], blockComments: [["<!--", "-->"]], stringQuotes: ["'", "\""] },
  { name: "Markdown", extensions: ["md", "mdx"], lineComments: [], blockComments: [["<!--", "-->"]], stringQuotes: ["`"] },
  { name: "Dart", extensions: ["dart"], lineComments: ["//"], blockComments: cStyleBlocks, stringQuotes: ["'", "\""] },
  { name: "Lua", extensions: ["lua"], lineComments: ["--"], blockComments: [["--[[", "]]" ]], stringQuotes: ["'", "\""] },
  { name: "R", extensions: ["r", "R"], lineComments: ["#"], blockComments: [], stringQuotes: ["'", "\""] },
  { name: "Dockerfile", filenames: ["Dockerfile"], lineComments: ["#"], blockComments: [], stringQuotes: ["'", "\""] },
  { name: "Makefile", filenames: ["Makefile", "GNUmakefile"], lineComments: ["#"], blockComments: [], stringQuotes: ["'", "\""] },
];

const extensionIndex = new Map<string, LanguageDefinition>();
const filenameIndex = new Map<string, LanguageDefinition>();

for (const language of languages) {
  for (const extension of language.extensions ?? []) extensionIndex.set(extension.toLowerCase(), language);
  for (const filename of language.filenames ?? []) filenameIndex.set(filename, language);
}

export function detectLanguage(filePath: string, firstLine = ""): LanguageDefinition | undefined {
  const basename = path.basename(filePath);
  const byName = filenameIndex.get(basename);
  if (byName) return byName;

  const extension = path.extname(basename).slice(1).toLowerCase();
  const byExtension = extensionIndex.get(extension);
  if (byExtension) return byExtension;

  if (firstLine.startsWith("#!")) return languages.find((language) => language.shebang?.test(firstLine));
  return undefined;
}
