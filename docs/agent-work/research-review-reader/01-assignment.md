# Research library and document review

Use the available width for research lists, reveal full titles on hover, focus, or touch, and give each queued item a dedicated review page. Keep queue pagination in the URL. Use a shared reader with page selection and zoom for public reading and private review. Keep visible labels with action icons.

The protected review-detail route is critical. It must return only the existing review metadata, to administrators, for a current submission that is ready for review. Retain the existing page-image, decision, CSRF, publication, and storage gates. No schema change is required. Roll back by reverting the frontend and its additive metadata endpoint together.

Verify role denial and review eligibility in the isolated lifecycle tests. Check a populated queue, compact titles, reading controls and decision flows in Chromium at wide and mobile sizes. Independent review is required before release.
