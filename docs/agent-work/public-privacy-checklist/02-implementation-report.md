# Implementation report

Implementation commit: `66d5f7c` on `codex/public-privacy-checklist`.

- Added repository-versioned Privacy Notice and Terms of Use pages and linked them from the public footer and sign-in. The privacy page describes account information, Firebase and browser storage. Managed policy authoring in PLAN remains separate.
- Phone sign-in requires an affirmative checkbox before calling Firebase. The browser and the submit handler both enforce the field. Google login remains available without phone consent.
- The signed-in account links to the deletion section. That section uses the published About project email and pre-fills only the subject. When About has no usable email, it displays a fallback. Nothing sends automatically or deletes account data.
- Added font licence files and links from Image Credits. Existing collection credit data was preserved.
- Production handoff: designate and confirm a monitored project inbox, identify the operator, approve retention for accounts, security logs and backups, and confirm the service providers used by the live host. Designate who will verify the account owner and coordinate requests across the application and Firebase, including retained scientific or audit records. Use the published project contact only after confirming it handles requests.

Verification on the current local working tree:

- Frontend Vitest suite: 353 tests passed. New tests cover a configured deletion email, the unavailable-address fallback, and terms cross-links.
- Targeted frontend ESLint and direct Next.js production build passed. Next.js reported an Atkinson Hyperlegible Next fallback-font warning.
- Browser smoke with synthetic configuration: unchecked consent blocked submission and shifted focus to the checkbox. Space toggled it. The account privacy link, deletion fallback, footer terms link, and 375 px terms view rendered. Neither a sign-in nor an SMS was attempted. No hosted settings, live consent, contact inbox, or retention practices were verified.
