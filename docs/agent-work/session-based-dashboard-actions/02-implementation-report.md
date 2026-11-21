# Session-based dashboard actions

Status is `IMPLEMENTED_AWAITING_REVIEW`. The implementation is in commits `05375c8234ec82584a5465fd98312b2c2c51fc6a` and `47ea4566569cf4422e1cb12706da78d2f5788909` on `codex/session-based-dashboard-actions`.

Dashboard actions use the existing valid session. Publication, editorial review, and account management no longer require a recent provider sign-in. Role permissions, expiry, revocation, CSRF, configured MFA, and publication readiness are enforced by their existing paths. A configured MFA denial is audited.

The categories, category editor, invitations, and signed-in account screen drop the repeat confirmation flow. A legacy confirmation response receives the ordinary permission denial. Google and phone sign-in and invitation acceptance still use the existing sign-in flow. The legacy backend endpoint and session fields remain available for compatibility. No migration is required.

OpenCode wrote the initial implementation. Codex recovered unrelated edits and restored the original media validation and test coverage after OpenCode changed them. The user authorized Codex to finish, leaving independent review pending. Earlier category styling and image fixes remain separate from the implementation commit.

## Checks

- The full backend suite passed 439 tests. After the final test edit, the focused authorization and publication suite passed 129 tests.
- The full frontend suite passed 337 tests after restoring the original category and media tests. The affected frontend files passed ESLint on the final source.
- The backend type check and build passed. `git diff --check` passed.
- The local frontend Docker build passed. It used the implementation commits and the existing uncommitted category styling and cover fixes. Turbopack reported a fallback font warning for Atkinson Hyperlegible Next.
- On localhost, readiness, account, and categories returned HTTP 200. Signed-out invitation access and category publication returned HTTP 401. Authenticated publication was exercised in tests.
