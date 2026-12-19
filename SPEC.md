# GitPulse technical specification

GitPulse processes a repository in four stages:

1. Discover files and apply a single shared filter policy.
2. Detect languages and classify physical lines as code, comment or blank.
3. Read Git history for additions/removals and blame current code lines for ownership.
4. Aggregate results and render table, JSON or Markdown output.

The `compare <from> [to]` command analyzes both Git snapshots without changing the working tree. It reports before/after/delta metrics per language and `git diff --numstat` totals. The `to` reference defaults to `HEAD`.

The `commit [ref]` command inspects one commit against its first parent and defaults to `HEAD`. It combines author/committer metadata, file-level numstat values, churn and net lines with physical code/comment/blank deltas. Root commits use Git's empty tree as the baseline; merge commits explicitly report that their first parent is used.

The `commits` command analyzes a selected history set. Selection modes are latest N, first N, all reachable commits, explicit refs, or an inclusive ancestor range. It aggregates totals by author and language, preserves per-commit results, and ranks commits by additions, removals, churn, changed files, physical code growth and physical code reduction. The default selection is the latest 10 commits at `HEAD`.

## Filtering

When Git is available and ignore rules are enabled, discovery uses the union of tracked and untracked, non-ignored files. Outside a Git repository, root `.gitignore` rules are applied during filesystem discovery. Explicit include patterns narrow the candidate set; extension filtering narrows it again; excludes win last. `.git` metadata is never scanned.

The exact surviving file set is reused by code, history and ownership analysis. Historical renamed or deleted paths that no longer survive the current filter are not attributed in the first version.

## Code classification

Language detection uses filename, extension and shebang rules. The scanner tracks strings and block comments so comment markers inside ordinary strings do not start comments. A mixed code/comment line is classified as code. This is a physical SLOC counter; it does not parse language syntax or calculate cyclomatic complexity.

## Git metrics

- History is derived from `git log --numstat` and supports Git date expressions.
- Author aliases match either author name or email.
- Ownership is derived from `git blame --line-porcelain` for current code lines.
- Date limits apply only to historical metrics because blame represents the current snapshot.

## Reliability boundaries

GitPulse continues to provide code and file reports outside Git repositories. A direct `authors` request fails with a clear message when Git metadata is unavailable. Files that cannot be read produce warnings and do not abort the complete scan.
