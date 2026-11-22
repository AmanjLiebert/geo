# Single-actor content publication

Implemented in `5ddc10558449506ec529932eb5750b93a4aa56d8`. The API and database allow an authorized editor to review and publish their own research, news, and managed pages and translations. References still require attribution when marked verified. The curated record command uses its active teacher or admin owner for publication. Role, account, media, and readiness rules remain in place.

Ran the full migration chain on isolated PostgreSQL 17. The same actor completed review and publication for research, news, Contact, and About. Tested missing source and contributor denials and verified that publisher and verifier identities remain required. Tested rollback after publication and reference verification, with existing rows retained. The reinstated reference constraint checks new writes after rollback. It is added without validating historical rows so valid content under the new rule does not have to be rewritten to revert the migration.

The full backend suite passed 451 tests. TypeScript and focused ESLint passed. Independent review remains pending before any hosted release.

The local API image built successfully. After verifying `backups/single-publication-before-13809965.dump`, applied only `SingleActorContentPublication1792737600000` to the local Compose database. The replacement API reported healthy. Public About returned HTTP 200. Signed-out access to research, news, and managed-page endpoints returned HTTP 401. The local smoke checks made no content changes.
