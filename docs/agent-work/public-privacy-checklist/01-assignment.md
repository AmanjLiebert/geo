# Public privacy and account transparency

User authorization: apply the relevant findings from the hosting checklist.

- Add repository-versioned privacy and terms pages, links in the public footer and account screen, and a manual account deletion request entry point using the published project contact.
- Require explicit agreement before the account form calls Firebase for a phone verification code. Preserve Google login, invitations, sessions, and access rules.
- Apply focused accessibility improvements and make the site font licences available.
- Keep commerce, marketing, age screening, optional tracking, database changes, automated deletion, and managed policy authoring outside this change.
- Review the operator, monitored contact, retention, and provider details before public release. Verify the deployed contact, consent gate, browser storage, and mobile and keyboard flows with a test account before release.
- Recovery: revert the source change and rebuild the frontend. No database migration, data deletion, permission change, or provider change is needed.
