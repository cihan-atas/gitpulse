import type { LanguageDefinition, LineKind } from "./types.js";

interface ScannerState {
  blockEnd?: string;
  stringQuote?: string;
}

function tokenAt(line: string, index: number, tokens: string[]): string | undefined {
  return tokens
    .filter((token) => line.startsWith(token, index))
    .sort((a, b) => b.length - a.length)[0];
}

function isEscaped(line: string, index: number): boolean {
  let slashes = 0;
  for (let cursor = index - 1; cursor >= 0 && line[cursor] === "\\"; cursor -= 1) slashes += 1;
  return slashes % 2 === 1;
}

export function classifyLines(content: string, language: LanguageDefinition): LineKind[] {
  if (content.length === 0) return [];
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  if (content.endsWith("\n")) lines.pop();

  const state: ScannerState = {};
  const blockStarts = language.blockComments.map(([start]) => start);

  return lines.map((line) => {
    if (line.trim().length === 0 && !state.blockEnd) return "blank";

    let hasCode = false;
    let hasComment = false;
    let index = 0;

    while (index < line.length) {
      if (state.blockEnd) {
        hasComment = true;
        const end = line.indexOf(state.blockEnd, index);
        if (end === -1) {
          index = line.length;
          continue;
        }
        index = end + state.blockEnd.length;
        state.blockEnd = undefined;
        continue;
      }

      if (state.stringQuote) {
        hasCode = true;
        if (line.startsWith(state.stringQuote, index) && !isEscaped(line, index)) state.stringQuote = undefined;
        index += 1;
        continue;
      }

      if (/\s/.test(line[index] ?? "")) {
        index += 1;
        continue;
      }

      const lineComment = tokenAt(line, index, language.lineComments);
      if (lineComment) {
        hasComment = true;
        break;
      }

      const blockStart = tokenAt(line, index, blockStarts);
      if (blockStart) {
        hasComment = true;
        state.blockEnd = language.blockComments.find(([start]) => start === blockStart)?.[1];
        index += blockStart.length;
        continue;
      }

      const quote = tokenAt(line, index, language.stringQuotes);
      if (quote) {
        hasCode = true;
        state.stringQuote = quote;
        index += quote.length;
        continue;
      }

      hasCode = true;
      index += 1;
    }

    const kind: LineKind = hasCode ? "code" : hasComment || state.blockEnd ? "comment" : "blank";
    // Backtick strings can span physical lines in the supported languages.
    // Single and double quote state is reset to avoid carrying malformed strings
    // and Rust lifetime syntax into following lines.
    if (state.stringQuote && state.stringQuote !== "`") state.stringQuote = undefined;
    return kind;
  });
}
