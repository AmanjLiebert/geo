# Pre-redeployment audit fixes implementation

Implemented in the existing `codex/visitor-map` working copy based on `4f81f2d`. The changes use the existing roles, media permissions, public document projection, and saved-record data. The deployment remains subject to its independent review and release gates.

## Audit findings addressed

| Findings | Change |
| --- | --- |
| 01, 03, 04, 06, 14, 19 | Sign-in resumes a validated internal destination and preserves filters. Authentication distinguishes an unavailable session service, expiry, and signed-out access. Research drafts can resume after sign-in in a separate tab with the same account. Account actions reflect the role. Google sign-in supports enrolled Firebase authenticator and text-message factors. The public mobile header shows a visible sign-in label and signed-in accounts have a level-one heading. |
| 02 | Updated Next.js, Sharp, Joi, and Firebase Admin and resolved High/Critical transitive advisories with targeted package changes. Both production dependency gates pass. |
| 05 | Public record pages can save a published record by its public identifier. The private account list links to eligible records and allows account-scoped removal. |
| 07, 10 | The research reader offers keyboard-accessible page text generated from the already approved image. Existing owner, admin and publication gates apply to every request. The publication detail shows its recorded version and available licence or usage information. |
| 08, 09, 11 | The research form links to its privacy terms and explains incomplete transfers separately from checking an existing upload. The privacy notice explains research data and allows a dedicated monitored contact independent of About. |
| 12, 13, 15, 16, 17, 18 | Improved the admin badge contrast, accessible link names, primary and secondary actions, and title target size. Review mode labels distinguish mode selection from publication. Hiding a map entry requires a confirmation. The main navigation gives working pages priority. |
| 20, 21, 22 | CI runs both opt-in PostGIS suites using separate disposable databases. The standalone frontend sends a framing and content policy. Public indexing is opt-in, with account, workspace and preview pages excluded. |

## Implementer verification

- Frontend production build and TypeScript passed in an isolated Next.js workspace. The frontend test suite passed 344 tests. Frontend and backend lint and the backend build and typecheck passed.
- Backend regular suite passed 468 tests. All three database-backed tests also passed in their focused runs against disposable PostgreSQL 18 with PostGIS 3.7. The research suite used real Poppler and Tesseract with synthetic S3, scanner and session fixtures. It verified authorized page text, cross-account denial, role denial and removal of public access after archive. A separate database exercise verified save idempotency, canonical record links, account isolation, and removal.
- Eight Chromium interaction checks passed with simulated sessions across 320px, 390px and 1280px. These covered the research return path, draft preservation and reauthentication, 503 recovery, staff filter preservation, private saved records, page text, review modes, map-hide confirmation, mobile navigation and privacy contact. Sampled axe checks on the public home and admin review reported no violations. The focused Impeccable source run reported zero findings.
- The standalone build returned the expected framing policy and public/private indexing behavior with indexing disabled and enabled. Five root-configuration tests and Compose configuration validation passed.
- The frontend production dependency scan reported zero findings. The backend scan reported zero High or Critical findings, with ten Moderate and two Low entries remaining. Both satisfy the existing High/Critical CI gate.
- Changed backend files passed Prettier. The full backend formatter still flags 11 pre-existing files after accounting for Windows line endings. CI runs its integration checks before this existing formatting gate.

## Independent review corrections

Scope: close the rollback and map visibility findings on PR #1. Keep the existing schema on upgrade, public content rules, user roles, and UI. Use the existing configured privileged MFA policy for map writes. A downgrade must stop before dropping stored research metadata. Verification uses the map HTTP fixtures and a disposable research PostGIS database. Production data, credentials, and server configuration are outside this correction.

- Map create, update, and hide now use the configured privileged MFA guard. The HTTP regression checks rejected and accepted staff sessions for all three routes.
- The research submission downgrade now rejects standalone publication type metadata before dropping any schema objects. The PostGIS regression asserts that the stored value is preserved.
- Local focused tests passed (12), as did backend TypeScript and formatting. The three research PostGIS tests require the disposable integration database in CI.

## Release verification still required

Review the critical diff independently. Exercise Google and configured staff MFA with a controlled account and verify the intended deployment's private storage, scanner, headers, archived publication behavior, monitored privacy contact, and rollback. Install the configured Tesseract language data on the target. OCR makes visible text available and flags its limits. Figures, equations and complex reading order require reviewed equivalents where the publication depends on them. No data migration is introduced by this task.
