# Deployment (not yet tried: JQ-801)

1. Create a managed PostgreSQL database.
2. Render: use `render.yaml`; set `DATABASE_URL` and `WEB_ORIGIN` to the Render service origin. Trailing slashes are normalized, and comma-separated origins are supported when additional browser origins are needed. Check your Render plan supports a pre-deploy command; if not, run `pnpm db:migrate` as a separate release step.
3. Optional separate Vercel frontend: use `apps/web` as the root directory with the Vite framework, enable access to workspace packages, set the Render URL in `apps/web/vercel.json`, and set the Render service's `WEB_ORIGIN` to the Vercel origin.
4. Check that `req.ip` shows the real client and adjust `TRUST_PROXY`.
5. Reference data and the first admin need JQ-110. The demo seed refuses `NODE_ENV=production`. For a throwaway **staging** database only, you can seed from your laptop with a strong `SEED_PASSWORD`. Never put real data there.

The API runs TypeScript with `tsx` (a runtime dependency); there is no separate API compile step.
