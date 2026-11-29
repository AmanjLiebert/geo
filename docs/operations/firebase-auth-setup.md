# Firebase Authentication setup

## Provider configuration

1. Create a Firebase project dedicated to the correct Geo-Kurdistan environment.
2. In Firebase Authentication, enable Google as the only first-factor sign-in provider.
3. Add the exact production and development hostnames to Authorized domains; do not include protocols or ports.
4. Register a web application and place its public configuration in the `NEXT_PUBLIC_FIREBASE_*` deployment values.
5. Create a narrowly controlled Firebase service account for backend token verification. Store its JSON outside Git at
   the path configured by `AUTH_FIREBASE_SERVICE_ACCOUNT_PATH` for PM2/local execution (relative paths resolve from the repository root), and restrict filesystem access to the deployment account. Docker Compose uses `FIREBASE_SERVICE_ACCOUNT_FILE` to mount that JSON as a secret instead.
6. Enable Identity Platform MFA before setting `AUTH_PRIVILEGED_MFA_REQUIRED=true`.

## Initial administrator

After migrations and the configuration/role seed succeed, create the first admin invitation from a maintenance shell:

```bash
INITIAL_ADMIN_EMAIL=admin@example.org docker compose run --rm api \
  node dist/identity/create-initial-admin.js
```

Set `INITIAL_ADMIN_EMAIL` to the administrator’s Google account email. The command refuses to run after an
active admin exists, revokes older unused bootstrap invitations, and prints the new token once. Deliver it through a
separate trusted channel and append it to the account URL as a fragment:

```text
https://example.org/account#invite=<one-time-token>
```

The invited person must sign in with the Google account whose verified email matches the invitation.

## Existing accounts

Before deployment, verify that active privileged users can sign in with Google on their existing Firebase user ID. A separate Google identity starts as a visitor. Revoke and reissue any still-needed pending phone invitations using the recipient’s Google email. Disable the Phone sign-in provider in the target Firebase project through the approved release process. Verify that any configured privileged MFA remains functional.

## Production checks

- A normal first sign-in creates only a visitor.
- The API rejects phone and other non-Google tokens during session creation and reauthentication.
- A mismatched, expired, accepted, or revoked invitation is rejected.
- Sign-out invalidates the PostgreSQL session immediately.
- Role changes and account disablement revoke existing sessions.
- Teacher and admin endpoints deny visitor sessions even if a request identifier is changed.
- Cookies have `Secure`, `HttpOnly` where applicable, `SameSite=Lax`, and no domain wider than required.
- CORS contains only the deployed frontend origins.
- No Firebase service-account file, ID token, invitation token, session token, or CSRF value appears in Git or logs.
