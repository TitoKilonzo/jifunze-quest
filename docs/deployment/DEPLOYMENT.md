# Deployment (not yet tried: JQ-801)

1. Create a managed PostgreSQL database.
2. Render: use `render.yaml`; set `DATABASE_URL` and `WEB_ORIGIN` to the Render service origin. Trailing slashes are normalized, and comma-separated origins are supported when additional browser origins are needed. Check your Render plan supports a pre-deploy command; if not, run `pnpm db:migrate` as a separate release step.
3. Optional separate Vercel frontend: use `apps/web` as the root directory with the Vite framework, enable access to workspace packages, set the Render URL in `apps/web/vercel.json`, and set the Render service's `WEB_ORIGIN` to the Vercel origin.
4. Check that `req.ip` shows the real client and adjust `TRUST_PROXY`.
5. Reference data and the first admin need JQ-110. The demo seed refuses `NODE_ENV=production`. For a throwaway **staging** database only, you can seed from your laptop with a strong `SEED_PASSWORD`. Never put real data there.
6. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` on the API service to enable password reset email. Use the credentials from your SMTP provider; never commit them. The reset email link uses the first origin in `WEB_ORIGIN`.
7. For private media, configure `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT` (for S3-compatible providers such as R2 or MinIO), `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_FORCE_PATH_STYLE` on the API service. Keep public bucket access disabled; the API verifies uploads and issues short-lived read URLs only to authorized learners.

8. Logs and errors: the API writes one JSON line per request and per failure to stdout, so the Render log stream is the single place to look. Search for `"level":"error"`; a user who reports a problem can quote the reference shown in the error message, which is the `requestId` on the matching lines. Set `LOG_LEVEL` (`debug`, `info`, `warn`, `error`, `silent`) to change the volume; the default is `info`. No external monitoring service is connected yet, so alerting is still manual.

The API runs TypeScript with `tsx` (a runtime dependency); there is no separate API compile step.
