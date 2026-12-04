# Research summaries, submission list, and PDF turnaround

Use compact rows on Dashboard → My Submissions and expose processing stages without requiring constant manual refresh. Add an optional plain-text summary to uploads, revisions, review, management, and the public publication detail. Keep an unpublished summary within the existing submitter and administrator access rules.

Reduce research PDF processing overhead with bounded rendering batches and bounded uploads. Retain quarantine, malware scanning, page and image limits, review, cleanup, and publication eligibility. Use an additive nullable migration and refuse to drop saved summaries on rollback. Existing publication abstracts and submission records retain their contents.

Verify migration recovery on a disposable database, optional and missing summaries, publish and clear behavior, failed or rejected documents, multi-batch page ordering, and responsive status updates. Production and shared data operations are outside scope. Independent review is required before release.
