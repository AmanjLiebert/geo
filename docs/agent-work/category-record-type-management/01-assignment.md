# Category and record type management

This is a critical task because it changes dashboard permissions and the scientific form contract used by stored records and public pages. The user authorized teachers and admins to manage record types and fields. The user subsequently authorized Codex to implement locally after the OpenCode attempts stalled. An independent reviewer must review the actual diff and record the result in `03-verification.md`.

## Dashboard workflow

- Add **Add subcategory** to each active top-level category. Open the existing category form with that parent selected. After saving a new top-level category, make the same action available from the confirmation or category row. Keep the two-level structure and the existing draft and publication rules.
- From a category or subcategory, let authorized staff view its record types and create, edit, or remove them from that category. A record type describes what staff are documenting, such as **Spring survey**. Its form fields describe what they enter for each survey. Creating a type in one category must leave other categories unchanged. For shared types, distinguish editing the selected category's form from a change that would affect other categories. Show which category and form an action affects before saving.
- Staff can add, label, reorder, and remove fields individually, mark a field required or optional, and enter the available options for choice fields. Use a live form preview and show examples before saving. Use the eight supported controls below. Keep existing location, evidence, and media workflows for those kinds of content.
- Create records through the existing dashboard flow. After a save succeeds, provide an **Add another record** action that carries forward the category, subcategory, and record type into a fresh form and carries over no values. Staff can repeat this without deciding the number in advance. Spreadsheet import and a bulk-entry screen are outside this assignment.

| Staff see | Example | Existing stored field type |
| --- | --- | --- |
| Short answer | Site code `007` | `text` |
| Longer answer | Field observations | `long_text` |
| Whole number | Number of springs `3` | `integer` |
| Number with decimals | Water temperature `18.5` | `decimal` |
| Yes or no | Flow visible | `boolean` |
| Date | Survey date | `date` |
| Choose one | Water clarity | `choice` |
| Choose several | Observed materials | `multi_choice` |

Use Short answer as the default. Let the user choose a different control before saving. Store stable field and option identifiers independently of editable labels. Display validation as a correction the user can make, such as “Enter a whole number,” and preserve meaningful zero, false, and leading-zero text values. Keep the existing required record details and scientific validation in the generated form.

## Permissions and preservation

- Allow teachers and admins to manage record types and fields. Enforce the approved permissions on every mutation in NestJS, including direct API requests, and keep category and record publication permissions separate. Visitors and signed-out users cannot use management endpoints.
- Reuse the existing category/type bindings, record types, versioned templates, translations, field validators, and audit events. Publish a changed form version for new records in its selected category with an atomic update to the active binding. Existing drafts, published records, and revisions retain their recorded template version and values. Field removals, option changes, and field type changes must leave historical values readable. An edit to a populated record through an older form must remain usable even when that form is unavailable for new records.
- Remove a type from new-record selection in the selected category by archiving the category/type choice. Show the affected category and how many existing records use the choice. Preserve records, bindings needed for history, existing public URLs, and readable public projections. Keep the existing General geological record choice available where it is the default or only option. Audit all changes and ensure stale editor saves or concurrent changes cannot create mismatched or partial bindings.
- Preserve existing evidence and publication rules, restricted geography, media approval, and visibility of draft or archived content. Define custom-type evidence behavior using the existing validated general-record policy. Any change to evidence rules requires its own approved scope.

## Acceptance and recovery

- Read `MAP.md` sections on scientific structure and identity permissions, `DESIGN.md` sections on structure selection and dashboard actions, and `PLAN.md` sections on authorization and supported categories. Once the role policy is approved, update the affected statements in those documents to match it.
- Run focused backend tests for allowed and denied roles, input validation, cross-category isolation, version activation, archive behavior, audit history, transaction rollback, and existing records. Cover old and new template versions side by side. Check that an archived choice disappears for new records while its records still open and retain publication visibility according to existing rules.
- Verify on the dashboard with keyboard and mobile layouts. Create a top-level category and subcategory, configure and preview a Spring survey form covering all eight controls, save two independent records, change the form, and archive the choice. Check visitor and non-authorized account behavior and the signed-out public view before and after. Verify loading, empty, session or request errors, and save/retry feedback.
- Run affected backend and frontend suites and builds. Any needed migration must be additive, preserve existing data, and be rehearsed with backup and restore on a disposable database containing representative drafts and published records. Document whether the previous app version can read records written through the new workflow, and rehearse a recovery that disables new management writes while preserving the new records and their form definitions. No deployment, shared-database migration, or production data changes are authorized by this assignment.
- Record implementation evidence in `02-implementation-report.md`. The feature remains `IMPLEMENTED_AWAITING_REVIEW` until an independent reviewer verifies the permission, history, publication, and recovery gates.
