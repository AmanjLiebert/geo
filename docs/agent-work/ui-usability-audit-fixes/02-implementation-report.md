# UI usability audit fixes implementation

Codex implemented all thirteen audit findings on branch `codex/ui-usability-audit-fixes` from base commit `3f122a7ed91a07e6c9c93e0f6f5805dab31cbf2b`. The implementation remains in the working tree with preserved earlier edits. There is no implementation commit yet.

## Changes

- Archive search and suggestions use the published record projection. The public list accepts a validated literal keyword, uses identical publication eligibility for counts and rows, and keeps the response shape. Header suggestions debounce keystrokes and use a bounded response. Search preserves context filters in the URL and distinguishes errors from empty results. Category pagination keeps later-page catalogue URLs resolvable.
- The homepage keeps the hero and independent content available when catalogue reads fail. Recent records use the published list. Research cards open the matching showcase detail, the map is labelled as a preview, and features in development have feature-level destinations. The mobile hero includes a browse action and the preview banner reflows.
- Category Save draft is the default submit action. Publication from the editor and catalogue requires a named confirmation. Category and record-type editors offer keep-editing and discard controls, with a browser warning on document exit. A failed publication preserves the saved category draft.
- Public and dashboard skip links target one main landmark. The collection rail uses manual scroll-snap controls. The record tabs use roving focus and manual activation. Record validation focuses a linked summary and connects errors to their fields. Footer groups have a consistent heading hierarchy and unique destinations.

## Checks

- Frontend Vitest suite passed all 345 tests. Backend Vitest suite passed all 455 tests. Frontend lint and changed-file backend lint passed. The isolated Next.js Webpack production build and Nest build passed. Git whitespace check passed.
- Chromium preview with synthetic API responses verified exact-title search, suggestion navigation to the published record, context-only filters and retained URL state, initial keyboard skip and focus, visible phone hero action, complete preview banner, manual rail scrolling, research destinations, and homepage recovery during a catalogue outage.
- The synthetic teacher session verified Enter saved a draft without a publication request, the category dialog kept unsaved edits, a confirmed publication request denied by the API preserved the saved draft, record-type cancellation preserved or discarded edits on request, record tabs moved focus and activated via keyboard, and the form focus summary linked to the invalid input.

## Independent review

Verification used a synthetic catalogue and a synthetic teacher session. The new SQL and the publishing flow still need independent review against a representative PostgreSQL database and the real authorization and readiness configuration. Context filters read public details in bounded batches, so large-catalogue search latency should be checked before release. No schema changes or deployment were made.
