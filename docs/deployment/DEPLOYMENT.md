# Deployment (not yet tried: JQ-801)

1. Create a managed PostgreSQL database.
2. Render: use `render.yaml`; set `DATABASE_URL` and `WEB_ORIGIN` (the Vercel URL). Check your Render plan supports a pre-deploy command; if not, run `pnpm db:migrate` as a separate release step.
3. Vercel: root directory `apps/web`, framework Vite. Enable access to files outside the root directory (workspace packages). Put the Render URL in `apps/web/vercel.json`.
4. Check that `req.ip` shows the real client and adjust `TRUST_PROXY`.
5. Reference data and the first admin need JQ-110. The demo seed refuses `NODE_ENV=production`. For a throwaway **staging** database only, you can seed from your laptop with a strong `SEED_PASSWORD`. Never put real data there.

The API runs TypeScript with `tsx` (a runtime dependency); there is no separate API compile step.
