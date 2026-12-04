# PM2/Caddy: one root environment file

Use Node.js 24.11+ and one repository-root `.env`, based on root `.env.example`. Fill in database URL, HTTPS domain/CORS, Firebase Admin project/path, public Firebase web settings and private media storage. For PM2 set `MEDIA_SCANNER_HOST=localhost`. Firebase service-account JSON remains a separate protected file outside Git. Never commit populated settings.

For an existing installation, manually transfer required values and move old backend/frontend `.env*` files into protected backups outside the module directories. Do not delete private files before verifying the replacement. Backend ignores module-local files; the frontend launcher rejects old module-local files so Next.js cannot silently load conflicting settings. No real secrets are automatically copied or changed.

The template defaults to local development. Set real `DATABASE_URL`, Firebase and media settings on each machine. `POSTGRES_PASSWORD` alone does not create a PostgreSQL user or configure its password, and `COMPOSE_DATABASE_URL` is not used by directly running applications. The database and its role must already exist. Use URL-encoded credentials and the actual database host in `DATABASE_URL`.

The current local configuration uses database `geo_kurdistan` and user `postgres`. `POSTGRES_DB`, `POSTGRES_USER` and `POSTGRES_PASSWORD` describe that connection, while the application actually connects through `DATABASE_URL`. Keep these values consistent; Docker uses `COMPOSE_DATABASE_URL` with host `database`. The GitHub template uses password placeholders, never your actual password. The same variable names are used locally and on the VPS; each machine keeps its own private root `.env`.

On your VPS, change these values in the same root `.env` **before building**:

| Setting | Production value |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `4200` (API) |
| `API_INTERNAL_BASE_URL` | `http://127.0.0.1:4200` |
| `TRUST_PROXY` | `true` behind Caddy |
| `AUTH_COOKIE_SECURE` | `true` |
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain.com` |
| `PUBLIC_SITE_INDEXING` | `false` for previews. Set `true` before building an approved indexable release. |
| `PRIVACY_CONTACT_EMAIL` | Monitored public privacy address. Keeps the deletion contact available during About page outages. |
| `CORS_ORIGINS` | `https://your-domain.com` |
| `NEXT_PUBLIC_API_BASE_URL` | empty |
| `AUTH_FIREBASE_SERVICE_ACCOUNT_PATH` | protected JSON path on that server |

Relative Firebase JSON paths resolve from the repository root in both local and compiled builds; absolute paths work too. Keep the JSON out of Git. Do not overwrite a populated `.env` when pulling or updating code.

From the repository root, as the non-root deployment user:

```bash
# Only when root .env does not already exist:
cp -n .env.example .env
nano .env
chmod 600 .env
npm --prefix backend ci
npm --prefix backend run build
# Back up an existing database first; stop if a command fails.
npm --prefix backend run db:migrate:prod
npm --prefix backend run db:seed:prod
npm --prefix frontend ci
npm --prefix frontend run build
pm2 start ecosystem.config.cjs --env production
pm2 save
pm2 startup
```

Execute the command printed by `pm2 startup`. Database/role initialization does not populate a scientific collection. All backend maintenance commands load root `.env`. PM2 applies production/loopback overrides. Injected shell or container values take precedence over file values. Next.js npm commands load root `.env` before starting Next; only `NEXT_PUBLIC_*` values are embedded publicly. Never prefix server secrets with `NEXT_PUBLIC_` or put them in Next.js `env` config. Rebuild the frontend after changing public configuration.

Point DNS at the VPS. Preserve existing Caddy sites and add:

```caddyfile
your-domain.com {
    encode zstd gzip
    request_body {
        max_size 2MB
    }
    @backend path /api/* /health/*
    reverse_proxy @backend 127.0.0.1:4200
    reverse_proxy 127.0.0.1:3200
}
```

Validate the host Caddyfile before reloading. Only Caddy exposes public 80/443. PostgreSQL/PostGIS, ClamAV, Poppler, FFmpeg, and Tesseract with English data must already be configured. Keep application, database and scanner ports private. Enable Google sign-in in Firebase and authorize the exact domain. Configure private media-bucket upload CORS for that HTTPS origin.

The API serves research page text through the same permission and publication checks as the approved page image. Install the matching Tesseract data before selecting additional language codes in `MEDIA_RESEARCH_OCR_LANGUAGES`. Verify “Page Text” on a public PDF and an authorized private review before release.

PM2 production uses API `127.0.0.1:4200` and frontend `127.0.0.1:3200`; local dev remains on 4000/3000. Check `sudo ss -lntp | grep -E ':(4200|3200)\b'` before startup to confirm those ports are unused. Restart only the three Geo-Kurdistan processes through `pm2 restart ecosystem.config.cjs --env production --update-env`, then save. Preserve other Caddy sites and validate with Caddy's existing service environment if it uses DNS-provider credentials. An empty Cloudflare token is a separate configuration issue; changing application ports does not repair it.

Create the first admin invitation with `INITIAL_ADMIN_EMAIL=you@example.com npm --prefix backend run auth:create-initial-admin:prod`; sign in with the matching verified account at the private invitation URL. Ordinary sign-in creates a visitor.

For updates: pull reviewed `main`, install locked dependencies, build, back up before required migrations, and `pm2 restart ecosystem.config.cjs --env production --update-env`. Verify readiness, sign-in/out, teacher/admin access, uploads and publication. Retain the previous release and off-server backups. Rollback this configuration by restoring the previous release and its protected per-module settings; no data/schema changes are introduced here.

For local development set root `NODE_ENV=development`, `AUTH_COOKIE_SECURE=false`, site/CORS to `http://localhost:3000`, and `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000`. Production uses secure cookies, HTTPS site/CORS, and an empty public API base for Caddy same-origin routing. Docker Compose still substitutes root settings and injects them into containers without mounting root `.env`; its scanner host uses `COMPOSE_MEDIA_SCANNER_HOST` (default `clamav`).
