# Implementation report

The public Research Library uses compact rows with a title and author, type, publication year, PDF page count, and direct Read Online action. The title opens details with the published summary when available. Desktop uses a type list with counts and mobile uses a native selector. Search, sort, type, and the 20-publication page offset travel in the URL and can be restored from the details and reader screens.

The catalogue endpoint derives page results, global type counts, and filtered totals from the existing readable-PDF eligibility conditions in one query. It groups types case-insensitively and validates filter input. The existing public search endpoint and PDF delivery paths retain their contracts. No schema or data changes were made.

## Implementer verification

- The backend build passed. Backend `npm test` passed with 468 tests and 3 opt-in skips. Both research PostGIS tests passed separately with disposable data, actual PDF rendering, and fixture storage and scanning. They verified filtering, counts, sort, empty offsets, and exclusion of unapproved, archived, draft, and rights-withdrawn items. Frontend `npm test` passed with 341 tests.
- Chromium verified desktop and mobile with 108 fixture publications across three types. It covered filtering and pagination, the details and reader links, return to the same results, empty results, and recovery after an API error. The earlier retry link preserved the fragment and could skip a request. It was replaced with a reload button and the browser check passed.
- Focused ESLint and `git diff --check` passed. The frontend production build passed with a fallback font warning for Atkinson Hyperlegible Next.

The changes are uncommitted alongside earlier work on `codex/visitor-map`, based on `4f81f2d`. The ongoing site was kept on its existing builds.
