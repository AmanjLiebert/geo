# Dashboard editor workflow implementation

The changes are in the working tree on `codex/dashboard-workflow-redesign`, based on `476fbb2c7395d98403d8714c5989f45397fb763c`.

## Changes

- Add record presents one list at a time for category, subcategory when applicable, and record type. The stepper retains selections when going back, starts from the category already being browsed, and keeps retry feedback in the active step. Long choice lists scroll within the step.
- The record workspace exposes its sections across the top, keeps classification in a compact line, and presents review as a neutral state. Record publication and editing of a published record use the dashboard confirmation dialog. Successful transitions update the record from the server response. Review transitions are blocked while record details or scientific fields have unsaved changes.
- Record, About, and category editors share primary, secondary, and destructive controls and a consistent presentation for action results. About shows one open editing section at a time. Save, publish, and take-offline results sit next to the controls. Subcategory creation confirms the saved draft in place and offers links to continue editing or return to Categories.
- Citation and media upload feedback stays with the corresponding form. Server authorization, publication policies, and storage operations continue through the existing APIs.

## Verification

- The full frontend suite passed with 347 tests in 34 files. ESLint, TypeScript, `git diff --check`, and the isolated Next.js webpack production build passed.
- Chromium with a synthetic teacher session verified the 320 × 640 setup steps without page scrolling, keyboard focus after changing steps, retained record type across Back, and recovery from a failed form load. It also verified that validation feedback leaves the accessible field name stable.
- The browser smoke covered editing and saving record details, blocking review while edits are unsaved, submission to review, neutral review presentation, canceled publication, a simulated HTTP 403, successful fixture publication, and return from published to editable draft with focus on its heading.
- The browser smoke covered a denied subcategory save with preserved form fields, a successful subcategory save with green status beside its next actions, and About validation, preview, save, canceled and denied publication, successful fixture publication, and cancellation of Take offline.
- Browser mutations used a local in-memory fixture. The real API, data persistence, file transfer, and screen-reader behavior were outside this smoke test. Independent review against the existing API remains pending.
