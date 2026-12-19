import assert from "node:assert/strict";
import test from "node:test";
import { classifyLines } from "../src/counter.js";
import { detectLanguage } from "../src/languages.js";

test("classifies blank, comment, code and mixed lines", () => {
  const language = detectLanguage("example.ts");
  assert.ok(language);
  const kinds = classifyLines([
    "",
    "// comment",
    "const url = \"https://example.com\"; // trailing comment",
    "/* block",
    " * continued",
    " */",
    "return 1;",
  ].join("\n"), language);

  assert.deepEqual(kinds, ["blank", "comment", "code", "comment", "comment", "comment", "code"]);
});

test("does not treat comment markers inside strings as comments", () => {
  const language = detectLanguage("example.js");
  assert.ok(language);
  assert.deepEqual(classifyLines('const value = "/* text */";\nconst hash = "//";', language), ["code", "code"]);
});

test("detects filenames, extensions and shebangs", () => {
  assert.equal(detectLanguage("Dockerfile")?.name, "Dockerfile");
  assert.equal(detectLanguage("src/main.ts")?.name, "TypeScript");
  assert.equal(detectLanguage("tool", "#!/usr/bin/env python3")?.name, "Python");
  assert.equal(detectLanguage("photo.png"), undefined);
});

test("does not carry Rust lifetime syntax into the next line", () => {
  const language = detectLanguage("example.rs");
  assert.ok(language);
  assert.deepEqual(classifyLines("fn borrow<'a>(value: &'a str) {}\n// comment", language), ["code", "comment"]);
});
