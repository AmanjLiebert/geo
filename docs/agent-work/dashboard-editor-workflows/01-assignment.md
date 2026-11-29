# Dashboard editor workflows

## Scope

Make Add record a compact flow with one choice at a time. Reduce the space above the record workspace, make editor actions and results visually consistent, and show feedback at the action that produced it. Cover record details and review, About, and category creation and editing.

## Critical boundaries and recovery

Preserve server authorization, revisions, readiness, confirmation guards, draft recovery, published visibility, media handling, and audit history. Verify publication UI with local synthetic data. This task does not authorize a release, visitor redesign, changes to production content, or schema changes. Revert this change set to return to the previous interface. No data migration is required.

## Verification

Check compact wizard transitions, keyboard and phone layouts, category creation success and denial, inline save feedback, and read-only review styling. Exercise success, denial, and cancellation for applicable lifecycle actions through synthetic data. Run lint, frontend tests, type checking, and the production build. Independent review of the publication UI remains required before release.
