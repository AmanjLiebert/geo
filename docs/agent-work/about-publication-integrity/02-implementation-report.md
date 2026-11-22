# About publication integrity fix

Implemented in `50009ce180a13d2ff0022e8dec39022f42365aa1`. The HTTP 500 came from PostgreSQL's independent-review trigger, which the earlier isolated test did not install. The new migration permits direct English About publication with an identified actor. Other independent-review rules remain unchanged. The migration changes triggers and functions without rewriting content.

- Isolated PostgreSQL 17 reproduced the original failure with the existing triggers. The fix passed same-author publication, taking the page offline, republishing, independent review for other content, and trigger rollback.
- Backend passed 449 tests, TypeScript, ESLint for the new files, and the Docker build.
- Validated the local backup at `backups/about-publication-before-b11a3034.dump`. Confirmed the API targets the local Compose database and applied only `AboutDirectPublicationIntegrity1792651200000`.
- Both publication trigger updates succeeded against one local About draft inside a transaction that was rolled back. The API is healthy and signed-out publication returned 401.

The hosted system remains pending independent review and user-authorized release. To roll back, revert this migration to restore the prior database trigger policy. No draft or published content rows are removed by rollback.
