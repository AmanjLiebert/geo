# Local preview seed results

Applied to the local Docker Compose database using the existing structure, records, evidence, media, map, research, and editorial services. The preview added 16 subcategory profiles, 28 published records, 16 references, and 2 approximate map entries. It also created a research draft and a news draft for the dashboard. The local catalogue now contains 39 published records and the map has 37 published entries. There are published examples in 33 active category/type combinations. The two configurations named “as” and “test type” were left as they were.

The subcategory and record images reuse seven existing rights-cleared files. Record captions identify contextual images. The map now includes the attached Rawandiz road-photo entry and the whole-record Sheikh Turab entry. Existing map entries, including synthetic examples, were preserved. No new storage objects were uploaded.

## Checks

- Node syntax checks and `git diff --check` passed. The scripts are local working-tree additions based on commit `4f81f2d46b7639f1aa10d877cfb221972cbb5692`.
- The dry-run executed the full workflow and rolled back. The subsequent apply succeeded. A second apply reported zero additions in every output category.
- The public API returned all 28 records and 16 profiles with images, and both map entries with approximate geometry and image metadata. Of 46 image requests, 45 returned image bytes on the initial pass. The remaining request returned HTTP 503, then returned HTTP 200 with WebP bytes on a focused retry.
- Edge rendered the measured-section detail at 1,280 px, the microfossils catalogue at 390 px, and the populated map list at both widths. The checked views had no horizontal overflow. The catalogue views decoded images successfully.

## Rerun

From the repository root, run the following PowerShell commands with the local Compose API service running. The preview runner expects an active local administrator, a migrated database, and the existing approved images. The container has a read-only filesystem, so the command streams the scripts into Node.

```powershell
$previewData = Get-Content backend/scripts/local-preview-content-data.cjs -Raw
$previewRunner = (Get-Content backend/scripts/seed-local-preview-content.cjs -Raw).Replace("require('../dist/", "require('./dist/").Replace("require('./local-preview-content-data.cjs')", "previewData")
$previewCode = "const previewData = (() => { const module = {};`n$previewData`nreturn module.exports; })();`n$previewRunner"
$previewCode | docker compose exec -T api node - --dry-run
```

Use `--apply` for the local transaction. Independent review remains pending.
