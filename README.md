# GitPulse

GitPulse combines codebase statistics with Git contribution and ownership data. It reports physical code, comment and blank lines by language, historical additions/removals by author, and current code ownership—both overall and per language—from `git blame`.

Türkçe ve ayrıntılı kullanım belgeleri için [GitPulse Kullanım Kılavuzu](./kullanım-kılavuzu.md) dosyasına bakın.

## Install and run

Requires Node.js 20 or newer and Git for contributor reports.

```bash
npm install
npm run build
npm link
gitpulse --help
```

During development:

```bash
npm run dev -- code
```

## Commands

```bash
gitpulse                  # code and author summary
gitpulse code             # language summary
gitpulse authors          # contribution and ownership summary
gitpulse files            # per-file code summary
gitpulse commit A         # inspect one commit's contribution and impact
gitpulse commits          # analyze the latest 10 commits
gitpulse commits --all    # analyze all reachable commits
gitpulse compare A B      # compare code metrics between two commits
```

Useful options:

```text
-i, --include <globs>       Include comma-separated globs
-e, --exclude <globs>       Exclude comma-separated globs
    --ext <extensions>      Limit extensions, for example ts,tsx,go
    --no-ignore             Do not apply .gitignore rules
    --exclude-generated     Exclude generated and dependency files (default)
    --include-generated     Include generated files
    --since <date>          Start date for commit statistics
    --until <date>          End date for commit statistics
    --alias <from=to...>    Merge an author name/email into a canonical name
-f, --format <type>         table, json or md
    --cwd <directory>       Directory to analyze
```

Examples:

```bash
gitpulse code --ext ts,tsx
gitpulse authors -i "src/**" --since "2026-01-01"
gitpulse all -e "fixtures/**,vendor/**" -f json
gitpulse commit HEAD
gitpulse commit 83                   # 83rd newest commit (1 = HEAD)
gitpulse commit abc123 --ext ts,tsx -f json
gitpulse commits --last 25 --top 10
gitpulse commits --first 10 --details
gitpulse commits --from v1.0.0 --to v2.0.0
gitpulse commits abc123 def456 012abc
gitpulse commit --last 10              # same as: gitpulse commits --last 10
gitpulse compare v1.0.0 v2.0.0
gitpulse compare 10 1                # 10th newest commit versus HEAD
gitpulse compare HEAD~10 HEAD --ext ts,tsx -f md
```

## Configuration

Create `.gitpulserc.json` in the analyzed directory:

```json
{
  "include": ["src/**", "scripts/**"],
  "exclude": ["src/generated/**"],
  "extensions": ["ts", "tsx"],
  "excludeGenerated": true,
  "aliases": {
    "old@example.com": "Ada Lovelace",
    "Ada L.": "Ada Lovelace"
  },
  "defaultFormat": "table"
}
```

Command-line values override configuration values. Include filters run first, followed by extension and exclude filters. `.git` is always excluded.

## Metric semantics

- A physical line containing code and a comment counts as code.
- Ownership counts current non-blank, non-comment code lines. Modified but uncommitted lines appear as `Uncommitted`.
- Commit inspection reports metadata, changed files, additions, removals, churn, net lines and physical code/comment/blank deltas against the first parent.
- Multi-commit analysis supports the latest/first N commits, all history, explicit commit lists and inclusive ancestry ranges. It aggregates authors and languages and ranks commits by additions, removals, churn, files changed and code growth/reduction.
- Commit comparison reads both snapshots directly from Git without checking them out. It reports language-level metric deltas and textual diff additions/removals.
- `--since` and `--until` affect commit, added and removed totals. Ownership always describes the current working tree.
- Commit totals include commits that changed at least one file surviving the active filters.
- Binary and unknown-language files are skipped from line statistics.
- Generated files, dependencies, lockfiles, minified assets, build output and common generated paths are excluded by default.

The initial language set covers common JavaScript/TypeScript, web, systems, scripting, JVM, data and configuration formats. Unknown extensions are ignored rather than guessed.
