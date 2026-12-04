# Implementation report

The localhost frontend showed an empty catalogue because it called `/api/v1/public/research/catalogue`, which returned HTTP 400 with the running API. `/api/v1/public/research` returned HTTP 200 and published items. The redesigned visitor page uses the existing list route and accepts responses where summary is absent.

The two-column reading layout puts research type, title, author, an excerpt of the published summary when present, and Read Online in each item. On narrow screens the articles occupy one column. Keyword search covers titles, authors, and types. Search and the page offset survive a visit to publication details or the reader.

The list API now returns the existing published translation abstract under `summary`. It uses the existing eligibility query and preserves its pagination and the prior catalogue route. No database migration or change to application data was needed.

## Implementer verification

- Both research PostGIS cases passed against disposable PostGIS with fixture scanning and storage. The list returned the approved summary and returned null after a published summary was cleared. Existing checks continued to exclude unapproved and archived material. The backend build and 468 backend tests passed with 3 opt-in skips. The 341 frontend tests passed.
- The frontend production build passed with a fallback font warning. Focused ESLint and `git diff --check` passed.
- Chromium passed with 108 fixture publications. It checked desktop and mobile, omitted and truncated summaries, full details, search by type, pagination, the PDF reader, and retry. The fixture rejected the newer catalogue route and recorded no requests to it from the page.
- The running public list returned two publications. Its existing detail response omitted the summary field. The execution policy blocked launching a separate production preview against that server. The existing site and database were not updated.

The changes are uncommitted alongside previous work on `codex/visitor-map`, based on `4f81f2d`.
