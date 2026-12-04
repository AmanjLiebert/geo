# Local catalogue and map preview

Populate the local Docker Compose database with sourced examples for the existing public geology taxonomy. Fill empty subcategory profiles and add records to unused category and type combinations where evidence supports the required fields. Add an example of the map’s attached-photo workflow and populate empty editorial and research dashboard lists.

Preserve existing records, drafts, map entries, and configuration. Reuse approved local media records with their existing rights and credits. Use contextual captions when the photo shows a different place or specimen. Use only existing public map geometry or published approximate landmarks. Production, external object-storage writes, taxonomic changes, and new release work are outside scope.

Dry-run the existing service workflows in a rolled-back transaction before applying the seed. Keep stable slugs, skip existing content, and rerun after applying to check idempotency. Verify the public catalogue, map, and image responses. If content needs withdrawing after commit, use the existing archive and hide workflows for the seeded items. Independent review remains pending.
