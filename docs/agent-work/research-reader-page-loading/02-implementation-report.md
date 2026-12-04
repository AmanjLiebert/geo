# Implementation report

The public and admin review readers request their visible image with high priority. Once it loads in a visible tab, they send one background HEAD for the next page with the normal route credentials. The browser cancels the request when leaving that page. HEAD transfers no image bytes to the browser.

The API can hold 24 prepared images for reuse for up to 30 seconds each. It caps preparation at 512 KiB per image and four concurrent preparations. It verifies byte length and checksum before storing a preview. Every request, including a request that can reuse prepared bytes, checks access and looks up the current derivative. The HTTP responses remain private and no-store. Cold requests and large page images can stream directly from private storage. ClamAV, original PDF access, and image format and resolution follow the existing processing rules.

## Implementer verification

- `npm test` passed with 468 backend tests and 3 opt-in skips and 341 frontend tests. The two opt-in research PostGIS tests also passed on a disposable database after the backend `npm run build`. They verified byte-identical responses, one storage fetch across preparation and the next read, body-free HEAD, and denial after rejection or archive even when the preview had been prepared. Focused ESLint passed across the changed source and tests.
- A Chromium fixture verified both reader routes, credentialed preparation, cancellation when jumping to another page, no preparation past the final page, and wide and mobile use. Timings with the updated API and live object storage remain unmeasured.
- The frontend production `npm run build` passed with `NODE_ENV=production`. The first attempt inherited a non-standard `NODE_ENV` and failed during prerendering. The successful run emitted a fallback-font warning for Atkinson Hyperlegible Next. `git diff --check` passed.

The working tree is `codex/visitor-map` at base `4f81f2d`. The follow-up is uncommitted alongside earlier research work. The disposable database was stopped after verification, and no application environment was updated.
