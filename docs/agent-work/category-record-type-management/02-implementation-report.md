# Category and record type management implementation

Code commit `de39af1e811e02aede3cf0091a5449ccafe77aff` on `codex/category-record-type-management`. The user authorized Codex to finish locally after the OpenCode attempts. This report records implementation checks. Independent verification remains pending.

## Behavior

- Categories now offer **Add subcategory** with the parent selected and **Record types** for active categories and subcategories. Adding the first type to a grouping category enables entries directly in that category.
- Teachers and admins can create, edit, and remove types for new entries. The builder includes a preview, field order, required fields, editable choices, and eight plain-language controls. Saved records pin their form versions, field keys, and choice values. Editing one category's form preserves other category bindings.
- Removing a type records its unavailability for new entries and retains its historical binding. The default General geological record and the last available choice are protected. Records keep their existing publication and evidence requirements. The saved draft offers **Add another record** with the same category, subcategory, and type and blank values.

## Local checks

- Backend full Vitest run passed 436 tests. The subsequent scientific-content run after the required multiple-choice correction passed 240 tests. Backend typecheck, build, and lint on the changed scientific and migration code passed.
- Frontend full Vitest run passed 336 tests. Frontend typecheck and focused ESLint passed. The local production build passed with a warning about missing fallback metrics for Atkinson Hyperlegible Next.
- Applied the migration to a disposable PostGIS 17 database restored from a pre-change backup with an existing draft and published record. Verified all eight controls, strict whole-number validation, blank second entry, preservation of zero, false, and leading zeros in text, stale writes, atomic failure, scoped edits, audit events, and archive with saved records. Four concurrent new-record and remove attempts each produced exactly one successful operation, with the other rejected safely.
- Restored a second backup containing the new form versions and records. Verified historical reads and that the signed-out projection preserved prior public content and hid drafts. A synthetic published fixture showed the pinned record type and choice labels. The existing publication checks still required evidence and media for a custom type.
- Browser smoke on localhost used a fixture account and the disposable database. Keyboard and pointer checks covered subcategory creation, form creation and edit, choice labels, two separate drafts, and the same-classification blank repeat form. At 390 pixels the builder had no horizontal page overflow. Browser automation stalled at the native removal confirmation. The removal result and preservation were verified via backend calls against PostGIS.

## Recovery and review

The migration adds a nullable availability timestamp. After staff use the feature, keep the migrated schema and current read paths during recovery. Temporarily block `POST` and `PATCH` category record-type management requests at the gateway, including the `/archive` action. Continue serving record reads and the current picker. A local HTTP rehearsal rejected the three management writes with `503` and retained the restored record and its template version. The older app can read the stored record data through its existing template-version contract, but it does not honor the new removal marker or resolve the new choice labels. Keep the newer read paths for recovery while those records exist. The migration intentionally refuses a schema downgrade that would discard availability history.

The independent reviewer owns `03-verification.md` and the release decision. Production deployment and shared database migration were outside this implementation.
