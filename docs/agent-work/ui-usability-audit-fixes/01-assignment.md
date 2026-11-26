# UI usability audit fixes

## Scope

Implement the thirteen findings in the public archive and dashboard usability audit. Search and suggestions consume the existing anonymous published record projection. Research remains a clearly labelled showcase. Category publication preserves existing server authorization, validation, MFA and audit history while requiring a deliberate action in the UI.

## Exclusions and permissions

No schema change, release, deployment, production data access, or expansion of access. Preserve other work already in the checkout. Use public-safe read APIs and synthetic fixtures. Dashboard mutations remain behind existing role and object checks.

## Recovery

Revert the scoped frontend change set to restore the previous behavior. Confirm a category draft saved before a failed publication remains recoverable through the category editor. This task does not modify data as part of installation or verification.

## Acceptance

Verify published and absent records, unavailable catalogue, filters and suggestions, intentional publication and draft navigation, keyboard landmarks and tabs, validation recovery, manual collection navigation, public link destinations, and phone layout. Run focused tests, frontend suite and build. Independent verification and release approval remain separate.
