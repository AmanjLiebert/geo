# Research dashboard management implementation

## Changes

- The dashboard opens on the research library. Search covers titles, contributor names, research type, and DOI. Status and sort controls and pagination use URL state. The editor can return to the same search and page.
- New Research opens the PDF form separately. My Submissions shows upload status, feedback, and revision links. The admin Review Queue opens scanned documents for decisions. The Archive uses the same searchable list.
- Admins manage all publications. Teachers can maintain the metadata and visibility of their own publications. Archive and restore are confirmed actions. They retain the earlier status in revision history and preserve the stable publication and PDF identities. Restoration checks publication eligibility.
- The management API checks object ownership, CSRF, configured privileged protections, and the publication version. Stale edits and lifecycle actions receive a conflict response. PDF replacement continues through the submission workflow.

## Implementer verification

- Backend and production frontend builds passed. Focused lint passed on both sides. The frontend suite passed 341 tests. The general backend suite passed 468 tests and skipped three opt-in database cases. The frontend build reported an existing font fallback warning.
- Both research PostGIS tests passed separately on a disposable database. The management case inserted 1,051 catalogue records and checked a deep results page, title ordering, type, author and DOI matching, staff ownership, CSRF, stale writes, archival, restoration, withdrawn rights, history, and reader access.
- Chromium verified the staff library at desktop and mobile widths with 1,051 synthetic publications, full-page navigation, keyboard focus, editing, archive confirmation and cancellation, restoration, and the separate role-specific views. The browser used an isolated fixture API.
- Changes remain uncommitted in the existing workspace. There is no new schema migration. No changes were made to a shared database.

## Release status

`IMPLEMENTED_AWAITING_REVIEW`. The implementation depends on the preceding research submissions task and its release gate.
