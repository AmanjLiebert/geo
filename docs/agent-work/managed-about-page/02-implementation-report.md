# Managed About implementation

Implemented in `58c0aab2c7592a7679fe94283400c22c6aba5e09` and `6bff108ac45d58423d5e2422cc505c072b28f4f9` on `codex/managed-about-page`.

The Site pages dashboard now opens a dedicated admin editor for the supplied About text, activities, public profiles, and website email. The preview uses the public article layout. The starting copy and supplied names are available on first edit. Contact details start blank.

Managed pages, the English translation, and the existing revision history store drafts and published versions. An admin other than the draft author can publish. The public endpoint only projects the latest published English snapshot. Concurrent saves check the expected revision. Review permissions, CSRF, configured MFA, archive state, and effective dates remain enforced. Existing plain-text content can be read and edited. No migration or account data changes are required.

- The full backend suite passed 446 tests and frontend passed 339 tests. The focused editorial suite passed 60 tests after the final projection edits. Backend type check, build and focused ESLint passed. Frontend focused ESLint and Docker build passed.
- Isolated PostgreSQL verified author and reviewer separation, stale and concurrent writes, publication history, draft isolation and removal of public contact data.
- Headless Chromium at 390px and 1280px verified the About layout and the editor with a fixture. The browser added and removed profiles, added an activity, edited the website email, saved the draft and opened its preview.
- Rebuilt the local API and frontend containers. The About route, editor shell, and public endpoint returned 200. The private draft endpoint returned 401 without a session. Local public content is awaiting its first publication.

No production deployment or content publication was performed. Independent review is pending.
