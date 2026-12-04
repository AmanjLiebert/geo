# Visitor map and teacher map workspace

Restore the homepage map, add a full public map, and add a separate dashboard workspace for selecting a whole record, one of its photos or videos, or a geology-related device upload. Preserve the Add Record workflow and defer research integration. Use the site's existing English-first authoring and public media policy.

Teachers manage their own map entries and select their own records. Administrators can manage all entries. Record entries use saved public locations, with the public projection rechecked on each read. Standalone uploads use the existing quarantine and processing pipeline and a point explicitly intended for public display. Publication is deliberate and requires rights-cleared, processed media where applicable. Public responses must exclude restricted coordinates, internal media identifiers and storage keys. Unpublishing an entry, record, location, or attachment must revoke the relevant public projection.

Use an additive migration. Recover by rolling back the application first and preserving the new tables and assets. Do not revert a populated map migration without an export and operator approval. No deployment, shared-data migration, or paid map operation is authorized.

Verify role and object denial, public location projection, upload processing gates, media revocation and range playback, desktop/mobile navigation, accessible place selection, empty/error states, and builds. Independent review is required before release.
