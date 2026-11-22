# Fix direct About publication in PostgreSQL

Allow the existing About workflow to publish with one identified actor even when the actor authored the draft. Scope the exception to English About content. Keep all other independent-review checks. Preserve existing content and revision history.

Use a new reversible trigger migration. Test against the original PostgreSQL triggers and verify other page types remain protected. Restore the earlier trigger policy by reverting the migration. Apply only to the local Docker database after a backup and isolated verification. Independent review is required before a hosted release.
