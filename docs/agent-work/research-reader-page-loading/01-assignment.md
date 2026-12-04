# Research reader page loading

Reduce waits when moving through published research and the admin review reader. Load the first visible page at high priority and prepare one subsequent page after the current page appears. Preserve PDF scanning, per-request publication and admin checks, private storage, the response no-store policy, and page quality. Keep the API copy bounded and transient, and tie it to the current derivative. Large pages and cold reads continue to stream from storage.

Verify next-page preparation, request cancellation and navigation, storage-read reuse, private and archived denial after a page was prepared, and unchanged image bytes. Revert the reader and API changes to recover the prior streaming path. This task requires no schema or real data changes. Independent review is required before release.
