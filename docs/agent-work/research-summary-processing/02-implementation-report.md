# Implementation report

Dashboard My Submissions now uses the research library’s compact rows. Feedback and summaries expand on demand. The list refreshes while it is visible and a PDF is queued or being processed, with a manual refresh available after automatic polling ends.

The shared research forms accept an optional plain-text summary of up to 2,000 characters. The additive migration stores it on submissions and protects saved summaries from a destructive rollback. Approval saves the summary in the publication’s existing translation abstract field. The public detail page renders that published value when present. An omitted summary preserves a saved value and an explicit blank can clear it.

The worker renders research previews in batches of five and uploads up to four page images concurrently. Malware scanning still precedes rendering. Existing preview limits, page order, and private media eligibility apply. Cleanup waits for the current upload batch to settle before removing partial output.

## Implementer verification

- `npm test` passed in the frontend with 341 tests and in the backend with 468 tests and 3 opt-in skips. `npm run build` passed for both projects. Focused ESLint found no errors in affected files.
- The opt-in `research-submissions.postgis.spec.ts` passed both tests on disposable PostGIS with real Poppler and fixture storage and scanning. It exercised summary validation and persistence, public projection, migration reversal with empty data, the rollback guard with saved data, and ordering across batches for a 12-page PDF.
- A Chromium fixture verified desktop and mobile submission rows, automatic status updates, optional summary entry, revision prefill, and public display. The first fixture attempt advanced statuses on request count and timed out under React development double invocation. It passed with explicit status changes in the fixture.
- A local 23-page PDF rendered in 2.865 seconds compared with 3.221 seconds using the previous per-page command sequence. Batch output matched all 23 PNGs byte for byte. This measures rendering on one fixture. Live scanning and storage latency were outside the measurement.

The changes are in the existing `codex/visitor-map` working tree at base `4f81f2d`. Earlier research work is uncommitted in some of the same files, so this follow-up has no separate commit. No application environment received the migration or updated services during verification.
