# Deployment and staging runbook (JQ-801)

**Status: deployment instructions.** Verify the current hosting state in the provider dashboard before applying changes.

Staging is a **throwaway** environment. Use demo data only. Never load real children's data (see `README.md`, "Before real use").

## 1. Choose a layout

| Layout | What runs where | `TRUST_PROXY` | Use when |
|---|---|---|---|
| **A. Render only (recommended for staging)** | One Render web service serves the API and the built web app; one Render PostgreSQL database. Config: `render.yaml`. | `1` (set in `render.yaml`) | Default. Fewest moving parts; the session cookie is first-party. |
| **B. Vercel + Render** | Vercel serves `apps/web` and rewrites `/api/*` to Render (`apps/web/vercel.json`). | Probably `2` (two proxies). **Verify; do not assume.** | You specifically want the Vercel front end. |

`TRUST_PROXY` is the number of proxy hops Express trusts. Too low and `req.ip` is a proxy's address, so the per-IP rate limits treat all users as one. Too high and a client can spoof its address. Check it with step 5.

## 2. Environment variables (API service)

| Variable | Staging value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | Set in `render.yaml`. The demo seed refuses to run when this is `production`. |
| `DATABASE_URL` | from the Render database | Set by `render.yaml`. |
| `WEB_ORIGIN` | the site's `https://` origin | **Required.** Browser POSTs send an `Origin` header; any origin not listed gets `403 BAD_ORIGIN`. Layout A: the Render service URL. Layout B: the Vercel URL (add the Render URL too, comma-separated, if you also use it directly). No path, trailing slashes are ignored. |
| `TRUST_PROXY` | `1` (A) or the verified number (B) | See section 5. |
| `AI_TUTOR_ENABLED` | `false` | Tutor UI and API are disabled unless explicitly enabled. Keep off until child-safety and data-protection sign-off. |
| `AI_ROUTE_TUTOR`, `AI_ROUTE_GENERATION` | `mock` | Set in `render.yaml`. No real AI vendor is approved for children (JQ-610, JQ-612). |
| `LOGIN_RATE_LIMIT`, `SESSION_HOURS` | defaults | Optional. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | optional | Enables password-reset email, user email notification preferences, and contact form forwarding. The forgot-password link stays hidden until SMTP is configured. `SMTP_USER` and `SMTP_PASS` go together. Never commit credentials. |
| `ADMIN_CONTACT_EMAIL` | optional | Admin inbox address for forwarded public `/contact` messages when SMTP is configured. Falls back to `SMTP_FROM` or `SMTP_USER`. |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE` | optional | Private media uploads. Keep public bucket access disabled. When omitted, Admin Media Library gracefully disables uploads and surfaces status. |

For local development, create the ignored root `.env` file and set the variables needed for your setup; the API defaults and validation rules are in `apps/api/src/config/env.ts`. Do not copy local values into deployment settings; configure production values in the hosting provider as described above.

## 3. First deploy

**Layout A**

1. Render dashboard: New > Blueprint > pick this repository. It creates the database and the web service from `render.yaml`.
2. On the web service, set `WEB_ORIGIN` to its own `https://...onrender.com` address and redeploy.
3. The start command runs `npm run db:migrate` and then the API, so migrations apply on every start. The Render free plan has no pre-deploy command; if you move to a plan that does, run `npm run db:migrate` there instead.
4. The free web service sleeps when idle and the free database expires. The first request after a sleep can take about a minute.

**Layout B (adds to A)**

1. Deploy the Render service as above.
2. Vercel: import the repository, root directory `apps/web`, Vite framework, workspace packages enabled.
3. In `apps/web/vercel.json` replace `REPLACE-WITH-YOUR-API.onrender.com` with the Render host.
4. Set `WEB_ORIGIN` on Render to the Vercel origin, redeploy, then do section 5.

## 4. Load data

Two separate paths. Never mix them on one database.

### 4a. Bootstrap a real database (production, or staging you intend to keep) (JQ-110)

`npm run db:bootstrap` creates the reference data (the four roles, levels and badges) and **one** administrator. No demo accounts, no demo content. It is safe to run again: it never creates a second administrator and never overwrites existing levels or badges.

1. Get a one-time password of at least 12 characters, not the demo password, and an email you control. Keep it out of shell history:

   ```bash
   read -rs BOOTSTRAP_ADMIN_PASSWORD && export BOOTSTRAP_ADMIN_PASSWORD
   ```

2. Run it from the repository root against the target database (leave `NODE_ENV` unset on your laptop, or run it in a Render shell where `DATABASE_URL` is already set):

   ```bash
   DATABASE_URL="<connection string>" BOOTSTRAP_ADMIN_EMAIL="you@school.example" \
   BOOTSTRAP_ADMIN_NAME="Your Name" npm run db:bootstrap
   ```

3. Sign in with that email and password. The account **must change the password** before it can do anything else. The password is never printed and is stored only as an Argon2id hash. The action is recorded in the audit log as `BOOTSTRAP_ADMIN_CREATED`.
4. Import and publish the verified curriculum from the Curriculum admin screen. The bootstrap does not load any content.

If the command says an administrator already exists, nothing was created; use that account, or create more users from the admin screen.

### 4b. Demo data (throwaway staging only)

The demo seed refuses `NODE_ENV=production`, so seed from your own machine against the **throwaway** staging database:

1. Copy the database's **external** connection string from the Render dashboard. If the connection is refused, try adding `?sslmode=require` (not yet tried here).
2. Choose a strong, private `SEED_PASSWORD`. Never use the shared demo password on a public host.
3. Run from the repository root (leave `NODE_ENV` unset):

   ```bash
   DATABASE_URL="<external connection string>" SEED_PASSWORD="<strong password>" npm run db:seed
   ```

The seed creates the same reference data, four demo accounts and the demo curriculum, and publishes it. Re-running it does not replace live content. The smoke test and the Playwright journey need these demo accounts. Delete the staging database when you are finished with it.

### 4c. Hosted public demo

Keep demonstrations isolated from production. In Render, create a **new Blueprint** from this repository and set its Blueprint file to `render.demo.yaml`. This creates a separate `jifunze-quest-demo` service and `jifunze-quest-demo-db`; do not point it at the production database or load real learner data.

After the service deploys:

1. Set `WEB_ORIGIN` to the new demo service's exact HTTPS origin and redeploy.
2. From PowerShell in the repository root, seed only the demo database. Paste its **external** database URL at the prompt; do not share or commit that URL.

   ```powershell
   $env:NODE_ENV = "development"
   $dbUrl = Read-Host "External DATABASE_URL for the demo database" -AsSecureString
   $dbCredential = New-Object System.Net.NetworkCredential -ArgumentList "", $dbUrl
   $env:DATABASE_URL = $dbCredential.Password
   $demoPassword = Read-Host "Enter the demo password: Jifunze@123" -AsSecureString
   $passwordCredential = New-Object System.Net.NetworkCredential -ArgumentList "", $demoPassword
   $env:SEED_PASSWORD = $passwordCredential.Password
   npm run db:seed
   $seedExitCode = $LASTEXITCODE
   Remove-Item Env:NODE_ENV, Env:DATABASE_URL, Env:SEED_PASSWORD -ErrorAction SilentlyContinue
   Remove-Variable dbUrl, dbCredential, demoPassword, passwordCredential -ErrorAction SilentlyContinue
   if ($seedExitCode -ne 0) { throw "Demo seeding failed with exit code $seedExitCode" }
   ```

3. Check the hosted demo with `npm run staging:smoke -- https://<demo-host>`.
4. Demonstration accounts use the emails in `README.md` and the password `Jifunze@123`. Keep this shared password only on the isolated demo; never use it for production or real learner accounts.

This repository cannot create the Render Blueprint or seed its database automatically. The configured production blueprint remains unchanged, and the demo seed still refuses to run when `NODE_ENV=production`.

## 5. Check the client address (`req.ip`)

1. Find your own public address, for example `curl -s https://api.ipify.org`.
2. Run:

   ```bash
   npm run staging:smoke -- https://<staging-host> --expect-ip <your public address>
   ```

3. The last check reads `GET /api/v1/admin/diagnostics/request-ip` (administrators only) and compares what the API sees with your real address.
   - It shows a proxy or private address: `TRUST_PROXY` is too low. Raise it by one, redeploy and run it again.
   - It shows your address: the value is right for this layout. Do not raise it further, because a higher value trusts client-supplied headers and lets a client fake its address.
   - Without `--expect-ip` the script can only catch private addresses, so always pass it for the real check.
4. Record the final value in the table in section 1.

## 6. Run the Release 1 journey

1. `npm run staging:smoke -- https://<staging-host> --expect-ip <address>` must end with "All checks passed." It signs in as the demo learner, teacher and admin and only reads data (opening a lesson marks it started).
2. Browser journey (learner completes a lesson, teacher sees the result) on a **freshly seeded** database. The test uses up the demo learner's tries, so run it once per database:

   ```bash
   npx playwright install chromium
   E2E_BASE_URL=https://<staging-host> SEED_PASSWORD="<strong password>" npx playwright test e2e/release1.spec.ts
   ```

3. Do the demonstration steps in `README.md` by hand once, on a phone-sized screen too.

## 7. Rollback

- Render keeps previous deploys: roll back from the dashboard.
- Migrations only move forward and run at start. Old code can meet a newer schema after a rollback, so do not ship a destructive migration (a dropped or renamed column) in the same release as the code that stops using it.
- Always read new migrations before committing; the partial index `assessment_attempts_one_open` must survive (a test checks it).

## 8. Database backup and restore drill (JQ-807)

Run `scripts/db-backup-restore.sh` against a **throwaway target database** (never restore over production) once a staging/PostgreSQL instance is provisioned:

```bash
chmod +x scripts/db-backup-restore.sh
SOURCE_DATABASE_URL="<source-postgres-url>" TARGET_DATABASE_URL="<scratch-postgres-url>" ./scripts/db-backup-restore.sh
```

What the drill verifies:
1. `pg_dump --format=custom` creates a portable binary dump and records backup duration and file size.
2. `pg_restore --clean --if-exists` restores into a clean target database and records restore duration.
3. Confirms the partial index `assessment_attempts_one_open` survives restore (`pg_indexes` count = 1).
4. Checks non-zero row counts on `users`, `curriculum_versions`, and `assignments`.

| Drill date | Operator | Source env | Target env | Backup time | Restore time | Partial index verified | Notes |
|---|---|---|---|---|---|---|---|
| _Pending live DB_ | — | Staging | Scratch | — | — | Pending | Script ready in `scripts/db-backup-restore.sh` |

## 9. JQ-801 acceptance checklist

- [ ] Render service and database created from `render.yaml`; health check green.
- [ ] `WEB_ORIGIN` set; sign-in works from the browser.
- [ ] Demo data loaded with a strong `SEED_PASSWORD`.
- [ ] `npm run staging:smoke -- https://<staging-host> --expect-ip <address>` passes and the verified `TRUST_PROXY` is recorded in section 1.
- [ ] Release 1 Playwright journey passes against staging.
- [ ] Layout B only: Vercel rewrite works and cookies and sign-out behave.
- [ ] Timed backup and restore drill (`JQ-807`) executed and recorded in section 8.
- [ ] Anything that differed from this document is fixed here.

## Notes

- The API runs TypeScript with `tsx` (a runtime dependency); there is no separate API compile step.
- Backup and restore drill (`JQ-807`) script and checklist are ready in `scripts/db-backup-restore.sh`; executing and timing the drill requires a live staging/target PostgreSQL instance.
- Not covered here: custom domains, monitoring and alerting (JQ-111), and any CD pipeline. `.github/workflows/ci.yml` only verifies; it does not deploy.

## Logs and monitoring
Logs and errors: the API writes one JSON line per request and per failure to stdout, so the Render log stream is the single place to look. Search for `"level":"error"`; a user who reports a problem can quote the reference shown in the error message, which is the `requestId` on the matching lines. Set `LOG_LEVEL` (`debug`, `info`, `warn`, `error`, `silent`) to change the volume; the default is `info`. No external monitoring service is connected yet, so alerting is still manual.
