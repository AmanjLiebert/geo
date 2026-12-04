# Pre-redeployment audit fixes

## Authorized scope

Address the 22 findings in `docs/pre-redeployment-audit-2026-12-04.md` in the existing release candidate. Preserve local research and map work, stable scientific IDs, publication eligibility, role permissions, private preview boundaries, and existing data. Use test fixtures and disposable databases for verification.

## Recovery and release gate

Keep changes recoverable through Git. Preserve additive API compatibility for existing records and PDFs. Keep release controls configurable and preview defaults private. Verify both builds and production dependency gates, session/redirect and access boundaries, accessibility and responsive workflows, and the dedicated PostGIS integration suites. Record any integration that requires an independently configured deployment or test account.

Deployment, remote operations, production data and secrets are outside this assignment. Independent verification and user release approval remain required.
