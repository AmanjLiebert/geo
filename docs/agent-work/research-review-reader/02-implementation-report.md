# Research library and document review implementation

- Removed the research dashboard’s fixed width cap. Library, Archive, and Review Queue use compact lists and labelled icons. Clipped titles reveal wrapped text on hover, focus, or tap without changing row height.
- Review opens on a dedicated page with a return link to the original queue page. Wide screens place the reader beside the decision form. Narrow screens stack them and provide a link to the decision form.
- The public and review readers share a scrollable image viewport, page selection, previous and next controls, Fit Page, Fit Width, and zoom. Public page links and browser history keep their page position.
- Added an admin-only metadata read protected by the same current-attempt and scanned-document criteria as the queue. The existing streamed page-image and review decision routes continue to enforce their authorization. The change adds no schema migration.
- Changes remain uncommitted in the existing workspace. The task stays `IMPLEMENTED_AWAITING_REVIEW`.

## Implementer checks

- Backend and frontend builds and focused lint passed. The frontend suite passed 341 tests, and the backend suite passed 468 tests with three opt-in integration cases skipped in the general run.
- The two research PostGIS cases passed separately on a disposable database, including the new detail route’s authorization, no-store response, projection, and denial before scanning and after a decision.
- Chromium verified the 100-submission queue, retained queue pagination, long-title hover, focus and tap, unchanged row height, wide and mobile review layouts, page jumps, fit and zoom controls, feedback, approval, teacher denial, and public deep links and browser history against a synthetic API.
