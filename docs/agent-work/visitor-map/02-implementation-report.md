# Visitor map implementation report

Implemented in the working tree on `codex/visitor-map`.

- The homepage previews the map and published places. `/maps` provides OpenStreetMap with selectable pins, a searchable place list, same-point grouping, and entry cards. Exact public points can open in Google Maps. Approximate points are labelled.
- `/dashboard/map` lets staff choose a whole record, an attached photo or video, or a device upload. It uses the record’s saved public location for record entries and a public pin for standalone uploads. Staff can preview, save drafts, publish, edit, and hide entries. The Add Record screens and editor are unchanged. Research selection is deferred.
- The publishing module enforces staff and object access and uses the public location view and current record, attachment, and media eligibility. Standalone uploads use the existing quarantine pipeline and are scoped to the map. Visitors receive streamed derivatives, with range support for video and rendered pages for PDFs.
- The additive migration preserves existing data. For recovery on an environment with populated map data, deploy the previous application and retain the schema and media. The down migration rejects removal when map entries or scoped uploads exist.

## Verification

- Backend build and TypeScript check passed. The full backend suite passed 468 tests with a disposable local PostGIS database. Focused publishing tests passed after subsequent typing and formatting changes. They exercised role and CSRF checks, object ownership, public and restricted geometry, non-point geometry, quarantine approval, hiding, attachment revocation, and HTTP range responses.
- Frontend production build and targeted lint passed. The full frontend suite passed 350 tests. The build reported a font fallback warning for Atkinson Hyperlegible Next.
- Edge browser smoke checks at desktop and mobile sizes covered chooser and publish actions, keyboard and pin selection, Google Maps link visibility, empty search, whole-record and attachment selection, and the upload-to-draft-to-public path. Browser checks used synthetic APIs and tile responses. Layout screenshots were inspected.
- No shared data was modified. Live object storage, worker processing, external tiles, and deployed video playback remain release checks for the independent reviewer.

## Public map redesign scope

The approved desktop mockups guide Browse Places and Map Mode. Mobile uses the Explore catalogue card with place-specific content. This change covers public read options, map selection, and responsive display. Teacher workflows, publication gates, media eligibility, geographic privacy, database schema, and deployment are outside scope.

Public filters apply only to the existing eligible projection and its approved public coordinates. Rollback restores the previous page and query contract together. No data rollback is required. Verification covers bounded reads, public projection, map selection, navigation, and card layout. Independent release review remains pending.

## Public map redesign implementation and verification

- `/maps` defaults to Browse Places, with 12 results per page, shared search and sorting, and Explore's photo-first catalogue card. Map Mode uses regional shaded relief, clusters, a selected-place card, and an expandable results list. On mobile, filters collapse and the same card has a shallower cover in the map preview.
- The public read contract adds content filters, name sorting, viewport bounds, total counts, and a public entry lookup. The existing eligibility projection still supplies all coordinates, media, and content. The overview loads up to 200 entries, with Search This Area available after zooming or panning. Public content metadata drives the filters because region and geological place type are unavailable on this projection.
- The regional relief was generated from [Mapzen Terrain Tiles](https://www.mapzen.com/blog/terrain-tile-service/) and is layered with the existing OpenStreetMap basemap. Attribution is visible in the map.
- Production frontend and backend builds, targeted lint, 350 frontend tests, and 469 backend tests passed. The backend suite ran with disposable local PostGIS. Targeted HTTP and PostGIS tests passed again after a test-only lint cleanup. The frontend build emitted the existing Atkinson Hyperlegible Next fallback warning.
- Browser checks used 12,480 synthetic entries at 320, 390, 820, and 1440 px. Checks covered responsive cards, bounded pagination, mode and filter state, area search, relief loading, keyboard pin selection, approximate-place details, document paging, missing images, empty results, and API errors. The codebase graph transport was unavailable; related source and tests were read directly.

## Local Docker filter verification

The user authorized refreshing only the local API container after confirming that the old image rejected public map filters with HTTP 400. The previous API image is available as `geo-kurdistan-api:rollback-before-local-map-filter`. The replacement uses the existing runtime image with the tested visitor-map controller, service, and query DTO. No migration or data change was performed.

The replacement API is healthy. Requests through the local proxy returned HTTP 200. Photos showed 37 matching places, and Videos and Documents showed the empty results state. Other Compose containers retained their existing instances. Independent release review remains pending.
