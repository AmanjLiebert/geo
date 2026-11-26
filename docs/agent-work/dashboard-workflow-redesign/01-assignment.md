# Dashboard workflow redesign

## Scope

Repair the dashboard usability findings for teachers and admins. Make landing actions and navigation explicit, standardize list and action patterns, improve the About editor and its validation and publication feedback, and fix keyboard access in Users and Invitations.

## Boundary and recovery

Keep visitor pages, API permissions, content, and schema outside the change. About continues using the current teacher/admin permission, revision, readiness, and publication checks. Test using synthetic data and never publish to a shared environment. Preserve the earlier pending-review changes. Revert only this dashboard change set if needed.

## Verification

Verify both roles and viewport layouts, default and stored sidebar behavior, records search, list empty/error states, keyboard tabs, About field errors, saving, preview, confirmation, denial, and draft preservation. Run frontend tests, lint, and a production build. Independent review remains required before release.
