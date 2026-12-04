# Research dashboard management

Make the library the first screen for teachers and admins. Add server-side search, status filtering, sorting, and pagination. Give new uploads, personal submissions, and the admin review queue dedicated views. Keep the visitor submission workflow available.

Allow admins to edit publication metadata and archive or restore any publication. Teachers can perform those actions on publications they submitted or own. Admins retain moderation of visitor submissions and their publications. Archiving withdraws public access and preserves stable identifiers, PDFs, references, and history. Restoration rechecks publication eligibility. Document replacement stays in the upload and review workflow.

This is critical work because metadata edits and archive or restore can affect public content. Use existing permissions, publication revisions, and private media. This change needs no schema migration. Roll back the application as a unit, with archived records and revision history retained. Deployment and permanent deletion are outside scope.

Verify search and pagination over a large disposable catalogue, role and ownership checks, stale edits, archive and restore, public visibility, and desktop and mobile keyboard flows. Independent review remains required for release.
