# Implementation report

Added 50 labeled fictional publications in six research types to the verified local Compose database. The two existing publications remain. Each fixture includes a one-page demo PDF, a fictional byline, and a summary saved on its published translation. The PDFs used Backblaze with the user's explicit authorization. The regular scanning, rendering, and approval services processed and published the fixtures.

The dry run found 50 missing fixtures. The first four uploads succeeded, but processing stopped because the seed passed the scanner timeout as an environment string. The correction uses the normal environment validator. The next run resumed those four assets and added all 50. Reapplying the seed kept 50 and added zero, so it issued no additional uploads.

Public API verification found 52 publications. The sample search yielded 20, 20, and 10 results across three pages. A database check confirmed 50 approved, scan-clean PDF records and 50 published summaries. Three representative page URLs returned WebP bytes. Chromium verified the desktop catalogue, the third page on mobile, and the online reader. The current API build omits the summary field, so the saved summaries are absent from the running cards. Node syntax and `git diff --check` passed.

## Rerun locally

From the repository root, use the local Compose API container. This streams the script into the read-only container.

```powershell
$seed = (Get-Content -LiteralPath backend/scripts/seed-local-research.cjs -Raw).Replace("require('../dist/", "require('./dist/")
$seed | docker exec -i geo-kurdistan-api-1 node - --dry-run
```

Use `--apply-backblaze` for the authorized local import. The uncommitted changes are on `codex/visitor-map` at base `4f81f2d`. No migration, hosted database, or deployment was involved.
