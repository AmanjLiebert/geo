# Dashboard workflow implementation

The changes are in the working tree on `codex/dashboard-workflow-redesign`, based on `3f122a7ed91a07e6c9c93e0f6f5805dab31cbf2b`. The branch also contains pre-existing uncommitted work from the preceding audit. There is no implementation commit yet.

## Changes

- Dashboard home and navigation expose role-appropriate shortcuts with visible labels and icons. The expanded sidebar is the default. Existing collapsed preferences persist, and About has a direct route with a unique active navigation label.
- Records, Categories, Research, News, Site Pages, Users, and About use a shared page header and consistent action styling. Records search and status filters are visible on entry and retain their URL state. List guidance gives users a next step when there are no results.
- The About editor shows public and draft states separately, identifies validation errors and links to their fields, focuses preview and validation headings, warns before discarding edits, and asks for confirmation on publication or removal from public view. The UI continues to use the existing permission, revision, and readiness contract.
- Users and Invitations use accessible tabs with one tab stop, arrow navigation, Home and End, and explicit activation.

## Verification

- Focused frontend tests passed (83). The full frontend Vitest suite passed (345 tests across 34 files). Frontend ESLint, TypeScript, and `git diff --check` passed.
- The isolated Next.js webpack production build succeeded and generated all 55 static pages. A transient external connection timeout recovered on retry.
- Chromium checks used synthetic admin and teacher sessions. They covered labeled navigation, persisted sidebar preferences, the mobile drawer, no horizontal overflow in About at 320 CSS pixels, visible Records search and its URL state, and keyboard navigation and activation in Users.
- About browser checks covered the invalid-title error summary and field link, keeping unsaved edits, preview focus, saving a draft, canceling publication, a server denial that preserved the draft, successful fixture publication, and canceling removal from public view. List loading, empty, and error rendering paths were checked in source. The browser smoke did not exercise every error state or screen reader.
- Publication checks ran against the local fixture with synthetic data. Independent review against the existing API and release approval remain pending.

To recover, revert only this dashboard change set while preserving the preceding audit changes. No data recovery or migration is required by this frontend change.
