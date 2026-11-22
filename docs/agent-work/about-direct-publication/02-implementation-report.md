# Direct About publication implementation

Implemented in `03c88e7e567c54534be00d77fabb46d34427cde2` on `codex/managed-about-page`. Teachers and admins can save, publish, and take About offline. Taking the page offline preserves the current draft and keeps publication history. Each change checks the expected revision. The existing admin permissions for other site pages remain in effect.

Backend passed 447 tests. Frontend passed 339 tests. Both type checks and the affected ESLint checks passed. An isolated PostgreSQL run verified same-author publication, stale write denial, taking a live page offline while preserving a pending draft, republishing, and revision history. HTTP coverage verifies both authorized roles, visitor denial, and CSRF.

The rebuilt API and frontend passed localhost smoke checks. The About editor and public endpoint returned 200. Signed-out publication and unpublication returned 401. The tested scope is the About page. No production deployment or content publication was performed.
