# Geo-Kurdistan Agent Coordination

This file is the small, durable index for delegated work. It is not a combined progress report and must not accumulate implementation details.

## Active task

| Field | Value |
| --- | --- |
| Task | Pre-redeployment audit fixes |
| Task folder | `docs/agent-work/pre-redeployment-audit-fixes/` |
| Status | `IMPLEMENTED_AWAITING_REVIEW` |
| Implementer | Codex |
| Reviewer | Independent review pending |
| Plan gate | Verify the 22 audit findings, authenticated and public workflows, security, accessible reading, and deployment readiness. |

Research revision PDFs and submitter identification remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/research-revision-pdf/`. Its gate covers migration recovery, owner-only PDF reuse, read-only rejected reviews, and admin-only submitter identity.

The local research preview seed remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/local-research-preview-seed/`. Its gate covers the local-only seed guard, approved PDF processing, audit records, and rerun behavior.

The public research reading page remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/public-research-reading-page/`. Its gate covers the published summary projection and visitor browsing and reading.

The earlier public research catalogue remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/public-research-catalogue/`. Its administrative-style visitor layout is superseded by the reading page. The earlier API route is still present in the source for compatibility.

Research reader page loading remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/research-reader-page-loading/`. Its gate covers fast page turns, expired and revoked access, and private preview delivery.

Research summaries, submission list, and PDF turnaround remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/research-summary-processing/`. Its gate covers summary visibility and migration recovery, compact submission tracking, and safe PDF processing.

Research library and document review remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/research-review-reader/`. Its gate covers review-detail authorization, queue navigation, and protected and public reading.

Research dashboard management remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/research-dashboard-management/`. Its gate covers staff ownership, large-catalogue search, publication metadata updates, archive and restore, and public reader access.

Research submissions and online reading remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/research-submissions/`. Its gate covers real-session uploads, private storage and scanning, admin review, corrected submissions, public page delivery, and migration recovery.

Visitor map and teacher map workspace remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/visitor-map/`. Its gate covers location and media eligibility, role boundaries, live upload and playback, and migration recovery.

Google-only sign-in remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/google-only-sign-in/`. Its gate covers Google sign-in, blocked phone exchange, and access for existing privileged accounts.

The public privacy checklist remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/public-privacy-checklist/`. Google-only sign-in supersedes its phone consent flow. Its operator, contact, retention, and deployed browser storage checks remain open.

The visitor catalogue and About usability changes remain `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/visitor-catalogue-audit/`. Their gate covers the catalogue API and UI together, including record eligibility and matched component builds.

The dashboard editor workflow changes remain `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/dashboard-editor-workflows/`. Their gate covers the record stepper, category creation feedback, and record and About publication controls.

The previous dashboard usability changes remain `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/dashboard-workflow-redesign/`.

The public and dashboard usability audit fixes remain `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/ui-usability-audit-fixes/`. Their gate covers public-search eligibility, category publication and draft recovery, and the corrected UI flows.

The one-actor content publication task remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/single-actor-content-publication/`. Its PostgreSQL and readiness verification gate remains open.

The About publication integrity fix remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/about-publication-integrity/`.

The direct About workflow remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/about-direct-publication/`. This migration resolves its conflict with the existing database triggers.

The original managed About implementation remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/managed-about-page/`. Direct About publication supersedes the earlier two-admin workflow.

Previous dashboard session changes remain `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/session-based-dashboard-actions/`.

Previous category and record type management remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/category-record-type-management/`. Codex implemented it with user authorization. Local workflow, role, version, public projection, and recovery checks were recorded. Independent verification and release approval remain pending.

Previous hosted content seed task is `COMPLETE` in `docs/agent-work/hosted-content-seed/`. Its gate covered seed source review, focused checks, and reported operator dry-run, readiness, and backup creation. Live import success was not verified by that task.

Previous PM2 production-port task remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/pm2-production-ports/`; this seed does not approve its release.

Previous efficiency task remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/project-efficiency/`; no approval is implied by this deployment task.
Previous single-root-env task remains `IMPLEMENTED_AWAITING_REVIEW`; this follow-up records further corrections and the user's explicit main-merge request, not independent approval.

Previous image-delivery task remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/explore-image-delivery/`; eligibility-preserving revalidation and smaller scientific thumbnails are preserved.

Previous additional-record task remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/more-sourced-records/`; its ten records and images were not changed by this performance correction.

Previous three-record task remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/sourced-teacher-records/`. Its records are preserved; this task adds seven distinct subjects/images under the user's subsequent authorization.

Previous category-profile task remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/main-category-profiles/`. The user explicitly authorized repopulating scientific records after the earlier reset; its zero-record state is intentionally superseded.

Previous local reset remains `IMPLEMENTED_AWAITING_REVIEW` in `docs/agent-work/teacher-content-reset/`. New category profiles intentionally supersede its empty-category-image state under the user's subsequent authorization; no scientific records were repopulated.

Previous task: Teacher record editor simplification remains `CHANGES_REQUIRED`; its assignment, implementation report, findings and original gate remain in `docs/agent-work/record-editor-simplification/`. This operational reset does not approve or resolve that work.

## Required file order

1. Implementer reads `01-assignment.md` and the repository source-of-truth documents named there.
2. Implementer changes only the authorized scope, runs focused checks, and writes `02-implementation-report.md`.
3. Reviewer inspects the actual diff and writes independent results in `03-verification.md`.
4. Only the reviewer changes this task to `COMPLETE`, `CHANGES_REQUIRED`, or `BLOCKED`.
5. A new task receives a new folder. Do not append the next phase to these files.

## Status meanings

- `READY_FOR_IMPLEMENTATION`: assignment is ready; implementation has not been accepted.
- `IMPLEMENTED_AWAITING_REVIEW`: implementer reports completion; independent review is pending.
- `CHANGES_REQUIRED`: reviewer found specific corrections.
- `BLOCKED`: work cannot continue without an external decision or dependency.
- `COMPLETE`: reviewer verified the plan gate and recorded evidence.

## Working boundaries

- One active task at a time.
- One agent edits the implementation at a time; do not make overlapping changes in the same files.
- Use a dedicated branch and report the exact commit hash.
- During implementation, run focused tests first. Run the broader phase gate once before handoff.
- During correction rounds, run only affected tests and type checks. Do not repeat full suites or production builds that already passed unless the correction changes dependencies, build configuration, routing/export behavior, or the reviewer explicitly requests them.
- Do not rebuild unaffected services or rehearse database recovery when the task has no schema/data change.
- Schema, authorization, storage, publication, or destructive-data work still requires the stronger checks appropriate to its risk.
- Reports must state commands and outcomes truthfully. “Not run” is acceptable; invented or inferred pass results are not.
- No agent may read, print, copy, change, or commit `.env` files, service-account keys, Backblaze credentials, production data, or other secrets.
- No deployment, merge to the main branch, migration against a shared database, or remote push unless the user separately authorizes it.

## Report size rule

Keep each report short and task-specific. Link to files and commits instead of pasting large diffs or repeating older phase history.
