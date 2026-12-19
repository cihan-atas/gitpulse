import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { discoverFiles } from "../src/discovery.js";
import type { AnalysisOptions } from "../src/types.js";

test("applies ignore, include, exclude and generated rules", async () => {
  const cwd = await mkdtemp(path.join(os.tmpdir(), "gitpulse-"));
  try {
    await mkdir(path.join(cwd, "src", "generated"), { recursive: true });
    await mkdir(path.join(cwd, "node_modules", "pkg"), { recursive: true });
    await writeFile(path.join(cwd, ".gitignore"), "ignored.ts\n");
    await writeFile(path.join(cwd, "src", "main.ts"), "const main = true;\n");
    await writeFile(path.join(cwd, "src", "main.js"), "const main = true;\n");
    await writeFile(path.join(cwd, "src", "generated", "api.ts"), "export {};\n");
    await writeFile(path.join(cwd, "ignored.ts"), "const ignored = true;\n");
    await writeFile(path.join(cwd, "node_modules", "pkg", "index.ts"), "export {};\n");

    const options: AnalysisOptions = {
      cwd,
      command: "code",
      include: ["src/**"],
      exclude: ["src/generated/**"],
      extensions: ["ts"],
      respectIgnore: true,
      excludeGenerated: true,
      aliases: {},
      format: "table",
    };

    assert.deepEqual(await discoverFiles(options, false), ["src/main.ts"]);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
