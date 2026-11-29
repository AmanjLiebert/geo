# Visitor catalogue audit fixes

Repair the findings in the visitor audit. Cover published-record search, collection and subcategory browsing, URL-backed filters and pagination, record rendering and accessibility, About, and preview-content navigation. Preserve access to Map, Research, Field, and Shop and retain their existing data. Improve their layouts and action colours without restoring any removed mock content.

The public API must preserve publication eligibility, approved media delivery, and location visibility. Keep existing public record URLs available and avoid data or schema changes. Use synthetic data for new cases. Preserve the dashboard changes already in the working tree. Recover by reverting this change set and using matched frontend and API builds.

Verify registered public routes and validation, published and excluded records, hierarchy, pagination, record URLs, rendering of all field types, keyboard navigation, 320-pixel reflow, and empty and failure states. Independent verification is required before release.
