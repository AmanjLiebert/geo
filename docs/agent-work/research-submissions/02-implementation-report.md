# Research submissions implementation

## Changes

- Added the shared PDF submission form at `/dashboard/research` and `/research/submit`. Signed-in users can track their own attempts, finish or replace incomplete uploads, and resubmit with corrections. Dashboard access still belongs to teachers and admins.
- Added an admin-only queue for reviewing scanned pages, correcting publication metadata, approving, or sending feedback. Approval creates a canonical managed research publication and revision in one transaction. The reviewer stewards the publication. The submission history holds the private submitter identity and earlier decisions.
- Replaced sample research, bundled PDFs, and sample research search results with a database-backed library and a page-image reader. Public routes return curated metadata and display derivatives after checking publication, rights, and media eligibility. Archiving withdraws public access.
- Scoped research media to the submission workflow. It uses expiring, size-bound PDF upload tickets, account and IP limits, private quarantine, malware scanning, and bounded rasterization. Failed queue handoffs return to a state the submitter can retry.
- Added migration `1792827600000-research-submissions.ts`. It expects the preceding visitor-map migration and preserves existing publications. Its down migration refuses to remove submission or upload history.

## Implementer checks

- Backend production build and affected lint passed. The general backend suite passed 468 tests with two opt-in database tests skipped in that run.
- Frontend production build, affected lint, and the frontend suite passed. The suite ran 341 tests. The build reported a font fallback warning for Atkinson Hyperlegible Next.
- `research-submissions.postgis.spec.ts` passed separately on disposable PostGIS. It exercises migrations and rollback, role and ownership checks, CSRF, limits, rejection, revisions, concurrent approval, archive, original-file isolation, and public derivative delivery. It uses real Poppler with local storage, scanner, queue, and session fixtures.
- Chromium smoke passed against a synthetic API, including the mobile submission and correction flow, keyboard focus, admin feedback and approval, and desktop page navigation. It checked signed-out, empty, and unavailable states and confirmed the sample PDF URL returns 404.
- The shared worktree contains pre-existing visitor-map changes. Research changes remain uncommitted alongside them. The migration was run only on a disposable local database.

## Release status

`IMPLEMENTED_AWAITING_REVIEW`. Live identity, storage and CORS, and malware scanning require independent verification. Public documents are raster page images. Readers can capture rendered pages, and the current viewer has no accessible text layer.
