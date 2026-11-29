# Visitor catalogue implementation

Codex implemented the visitor audit fixes in the working tree based on `476fbb2c7395d98403d8714c5989f45397fb763c`. The existing dashboard edits remain in that tree. This task has no separate commit.

## Changes

- The public scientific controller and service accept exact record types, direct category scope, and optional type facets. Collection results and counts use the same publication and query criteria. Direct record lookup uses the existing public record projection and supports slugless records by public ID. The slug stays in a validated query parameter so allowed 160-character slugs fit the HTTP router contract.
- Explore displays the published category hierarchy, breadcrumbs, record links, and URL-backed search, filtering, scope, and pagination. Collection pages retrieve six records at a time. The record page retrieves the record directly and uses a small results window for adjacent links. Return-to-results preserves the originating query and page. Search by Region, Geological age, and Formation remains available on the global search page.
- The record reader formats all eight supported field types, uses lists for multiple choices, separates prose paragraphs, and retains zero and negative boolean observations. Missing photographs use a compact notice. Documents and videos without public previews show their descriptions and rights information.
- Home prioritizes the published catalogue and search. Map, Research, Field, and Shop are accessible in the main menu and footer. The global search defaults to published records and offers research examples as a separate selection.
- About brings the first short introduction paragraph before the hero photograph and keeps the editorial text. The page labels its publication date and offers a retry and an Explore link when its content is unavailable. Explore retry reloads the current URL so it makes a new request after an outage.

## Implementer checks

- Frontend Vitest suite passed all 346 tests. Backend Vitest suite passed all 461 tests. Both type checks, linters, and production builds completed.
- A disposable PostGIS container ran the repository's 23 migrations. Synthetic records verified literal keyword matching, exact type, category descendants and direct scope, pagination totals, 160-character and slugless lookups, and exclusion of drafts and unrelated categories. The smoke test seeded synthetic rows directly to isolate the read path.
- A loopback fixture verified Home, published search, nested Explore browsing, URL filter and page restoration, eight scientific field types, public region text, document preview messaging, and the About hierarchy. Keyboard activation and no horizontal overflow were checked at a 320-pixel viewport. Simulated 503 responses on Explore and About showed the expected actions, and pressing Retry restored both pages after service recovery.
- The first HTTP check exposed Fastify's path parameter length cap. Moving the validated record slug into the query preserved the full accepted length. The first browser retry check exposed stale error state on Explore. Reloading the current URL fixed recovery in the repeated check.

## Release and recovery

Independent verification is pending. The frontend works with the current API and the updated catalogue API. After release approval, a local frontend refresh can use `docker compose up -d --build --no-deps frontend`. The updated API enables server-side collection filtering and direct lookup. Recovery is to use the previous images. There are no migrations or shared data changes in this task.

## Follow-up after the visitor review

- The local API rejected the new collection parameters and treated the slug route as a UUID lookup. Both failures returned HTTP 400 and surfaced as a server render error in the browser. The frontend recognizes these responses and falls back to the same published collection and UUID endpoints the older frontend used. In that mode keyword matching uses public summaries, with exact type, direct category scope, and pagination applied to the published list. Other failures keep their original status.
- Research keeps its existing entries, detail pages, online reader, and PDFs. The library uses a visible search form and a shorter header. The reader uses a single column with bounded line length. Map, Field, and Shop keep their routes and use compact status pages with named headings and consistent action priority.
- Shared action defaults had higher CSS specificity than the semantic colours. The default colour variables now yield to their assigned action roles while the existing shared sizing and spacing still apply.
- The follow-up passed 349 frontend tests, TypeScript, lint, and the production build. A temporary production frontend used the unchanged local API to filter Explore, open a published record, return to the filtered collection, and search the archive. The browser check found no React 441 error. Desktop and 320-pixel keyboard checks verified the restored navigation, Research reading, and the distinct primary and secondary action colours.
