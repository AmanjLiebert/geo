# Session-based dashboard actions

Status is `IMPLEMENTED_AWAITING_REVIEW`.

## Implementation

High-risk dashboard actions (category publication and unpublication, editorial review, account management actions, and invitation flows) no longer require a repeat identity confirmation based on session age. The backend high-risk gate in the access guard now checks the configured multi-factor authentication requirement (`AUTH_PRIVILEGED_MFA_REQUIRED`) against the current authenticated session's MFA state instead of applying a recency check against the original or last identity confirmation.

- Authenticated sessions, expiry and revocation, role and operation permissions, CSRF checks, audit events, and publication readiness continue through their existing paths.
- Initial sign-in MFA and configured MFA enforcement are preserved. When MFA is configured and the current session has not verified it, the high-risk action is denied with problem code `mfa_required` and audited as `authorization.mfa-denied`. The denial is a clear permission denial and does not offer or require a repeat identity confirmation.

Frontend:

- The categories page, category editor, users page, and signed-in account screen no longer render repeat-identity confirmation prompts or links.
- Protected-action failures are handled as the ordinary permission denial. The retired `reauthentication` error kind is no longer produced; legacy `reauthentication_required` problem codes and plain 403 responses are treated as `forbidden` with the ordinary access-denied message.

## Changes

### Committed on `codex/session-based-dashboard-actions`

- `05375c8` — `fix: use valid sessions for dashboard actions`: backend access guard, backend authorization and publication tests, frontend reauthentication removal, frontend API error mapping, and aligned MAP/DESIGN/architecture text.
- `47ea456` — `fix: preserve user list permission errors`: follow-up to user list permission error handling.
- `dbdc0e4` — `docs: record dashboard session verification`: task documents.

### Uncommitted in the working tree during this implementation session

- `backend/src/platform/problem-details.filter.ts` — accepts the `mfa_required` problem code while retaining the legacy `reauthentication_required` code. Edited during this session; not yet committed.

### Uncommitted pre-existing frontend edits (preserved, not reverted)

- Category button and draft-cover related edits in `frontend/src/app/dashboard/categories/page.tsx`, `frontend/src/app/dashboard/categories/page.module.css`, `frontend/src/components/dashboard/category-management/category-editor.tsx`, `frontend/src/components/dashboard/record-list/record-category-nav.tsx` and its test, `frontend/src/lib/category-management-api.ts`, and `frontend/src/lib/dashboard-api.ts`. Left untouched per task instructions.

## Checks

Run during this implementation session (2026-11-21):

- Backend focused authorization and publication suite (`vitest run src/identity/access.guard.spec.ts src/scientific-content/records-http.spec.ts`): **2 files / 129 tests passed**.
- Backend full suite (`npm run test`): **54 test files / 439 tests passed** (final full run after the last test edit).
- Backend typecheck (`tsc --noEmit`), lint (`eslint src`), and build (`nest build`) passed; `git diff --check` passed.
- Backend `format:check` (`prettier --check "src/**/*.ts"`): **failed repo-wide**; treated as pre-existing and unrelated to this task.
- Frontend full suite (`npm run test`): **32 test files / 329 tests passed**.
- Frontend lint: **passed**.
- Frontend production build: **failed at static prerender** of `/field`, `/_global_error`, and `/research/cataloguing-regional-formations/read` with `TypeError: Cannot read properties of null (reading 'useState')` at `frontend/src/components/auth-provider.tsx:16:27`; the typecheck-equivalent passed during the build before the prerender failure. The failing files are unmodified in git and were treated as likely pre-existing and unrelated to this task.
- Frontend focused checks on the touched API and category-nav test files: **4 files / 86 tests passed**.

## Failures and limitations

- Frontend production build does not complete static prerender in this environment; the failure is in unmodified source and was not treated as a task regression, but it must be independently resolved or explained before release.
- Backend `format:check` fails across the repository; pre-existing condition.
- Live runtime smoke checks (HTTP status behavior on localhost) were part of the earlier verification pass for this task; the final committed state should be re-smoked during independent review.

## Current diff baseline

As of the final check in this session, uncommitted working-tree changes versus `HEAD` (`dbdc0e4`):

- 8 modified files, **77 insertions / 15 deletions**:

  - `backend/src/platform/problem-details.filter.ts`
  - `frontend/src/app/dashboard/categories/page.module.css`
  - `frontend/src/app/dashboard/categories/page.tsx`
  - `frontend/src/components/dashboard/category-management/category-editor.tsx`
  - `frontend/src/components/dashboard/record-list/record-category-nav.test.tsx`
  - `frontend/src/components/dashboard/record-list/record-category-nav.tsx`
  - `frontend/src/lib/category-management-api.ts`
  - `frontend/src/lib/dashboard-api.ts`

- The task implementation itself (backend guard and tests, publication HTTP tests, frontend reauthentication removal, API error mapping, aligned docs) is present in commits `05375c8`, `47ea456`, and `dbdc0e4` on `codex/session-based-dashboard-actions`.
- The uncommitted `backend/src/platform/problem-details.filter.ts` change is task-related and is the only task-related change still pending in the working tree.
- No staging, committing, deploying, merging, or pushing was performed during this session; no credentials, keys, backups, or production data were read, printed, or committed.

## Handoff

Stop here for independent review by Codex. The task remains `IMPLEMENTED_AWAITING_REVIEW`.
