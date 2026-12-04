# Research submissions and online reading

## Scope

- Use a shared form for the dashboard and signed-in visitors. Collect title, research type, author name or names, a PDF, and permission to publish it online.
- Staff and visitors can submit research. Only admins can review the scanned pages, request corrections with feedback, or approve an attempt for publication. Submitters can see their own feedback and submit a revised version.
- Replace sample research in the public library and search with approved publications. Serve one processed page image at a time through the API. Keep originals in private storage.
- Preserve the existing managed research and reference APIs. Existing research enters the new public reader through the explicit submission and approval workflow.

## Security and recovery

- Use signed, expiring upload tickets and the existing private quarantine and malware scanner. Limit submissions to one PDF per attempt, at most 10 MiB and 50 pages (or the worker's lower configured limit), and five attempts per account per rolling 24 hours. Use the existing IP rate limiter and session/CSRF controls.
- Keep attempts and feedback for audit. Serialize replacements and decisions for the active attempt. Link approved submissions to the canonical research publication atomically.
- The migration is additive. Revert application code first if needed. The migration down must refuse to discard submissions if any exist. Keep the database and object storage together in backups. Disable the new routes or archive an affected publication to withdraw it from the public reader.
- Scope excludes deployment, shared data changes, imports of mock documents, and guarantees against copying rendered pages. Any expansion to full research authoring remains a separate task.

## Acceptance gate

- Exercise signed-out denial, visitor ownership, staff and admin boundaries, CSRF, bounded uploads, quarantine, safe preview, feedback, resubmission, approval, archive, and signed-out page reading.
- Verify migrations on an isolated database, including rollback protection. Run affected backend and frontend tests, type checks, and builds. Inspect keyboard operation, narrow layouts, and loading, empty, and error states.
- Independent review and an end-to-end environment with real session, storage, and scanning are required before release.
