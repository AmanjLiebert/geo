# Implementation report

- Reproduced HTTP 400 by passing a blank optional `summary` to the upload DTO in the running API. Its whitelist rejected the new field. The frontend omits an unused summary and still sends an explicit clear for a saved summary. Revision and review forms adapt when the older API omits the summary field.
- The reported rejected record still had a clean, approved PDF and 23 recorded preview pages. The review detail now keeps the reader and feedback available after requesting changes. The owner can preview that PDF and either send a new attempt using it or upload a replacement.
- Migration `1792834800000` retains existing attempt rows and permits reusing the asset only when the previous attempt was rejected, through the owner-only service. It enforces a single non-rejected attempt per asset in PostgreSQL. Reusing a clean asset retains quota and publication consent checks. The down migration refuses to drop history.
- The admin queue and detail show the submitting account name and email separately from the paper author. Owner and public responses exclude these fields.

## Implementer verification

- Both PostGIS integration tests passed on disposable data, covering the migration round trip and its history guard, preview access denial, retained pages after rejection, concurrent revision requests, no storage or queue work on reuse, private identity projection, and a replacement PDF. Backend build and 468 regular tests passed with 3 opt-in skips. Frontend build, lint, and all 341 tests passed. The frontend build emitted a fallback-font warning.
- Chromium tested the account labels, retained PDF after rejection and reload, owner preview and reuse on mobile, and a legacy replacement request omitting summary. The first UI pass exposed a feedback form remaining active after rejection. The corrected render leaves feedback read-only and passed the browser check. The UI detector reported no findings.

The change is uncommitted alongside earlier work on `codex/visitor-map` at base `4f81f2d`. The live database was inspected only for the reported submission's status and preview count. The migration and updated builds have not been applied there.
