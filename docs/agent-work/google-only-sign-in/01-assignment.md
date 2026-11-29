# Google-only sign-in

The user requested removal of phone sign-in and retention of Google sign-in.

- Remove the phone form and SMS verification. Require Firebase-verified Google sign-in for new sessions and reauthentication.
- Issue and redeem verified Google-email invitations, including first-admin setup. Preserve historical phone invitation records and the existing revoke operation.
- Preserve user IDs, roles, saved records, audit records, stored contact data, and valid sessions. Account merges, role reassignment, cloud configuration and deployment are outside this task.
- Verify both sign-in paths, Google-email matching and the account UI. Confirm privileged access through a linked Google account before release. Revoke and reissue pending phone invitations through the existing admin workflow as needed.
- Roll back the API and frontend together. No schema migration or data rewrite is required.
