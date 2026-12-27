# Deployment guide

## Frontend — Vercel

- Root Directory: `frontend`
- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Install Command: `npm install`

Required environment variable:

- `VITE_API_URL=https://<render-service>.onrender.com/api`

Do not put MongoDB or JWT/session secrets in `VITE_*` variables. Vite exposes all `VITE_*` variables to browser bundles.

The repository uses hash routes. [frontend/vercel.json](frontend/vercel.json) also provides an SPA fallback for direct and rewritten requests.

## Backend — Render

- Root Directory: `backend`
- Runtime: Node
- Build Command: `npm ci`
- Start Command: `npm start`
- Health Check Path: `/api/health`

Required environment variables:

- `MONGODB_URI`: MongoDB Atlas connection string for the existing database.
- `SESSION_SECRET` (optional): a unique, long random secret. If omitted, the server generates one at startup, so users must sign in again after a server restart or redeploy.
- `FRONTEND_URL`: the exact deployed Vercel origin, for example `https://your-app.vercel.app`. Multiple origins can be comma-separated.
- `NODE_ENV=production`
- `PORT`: normally leave unset because Render supplies this automatically; the app falls back to `5000` for local use.

Do not set `MONGODB_URI` or `SESSION_SECRET` in Vercel.

## MongoDB Atlas

1. Keep the existing database and records unchanged.
2. Use the existing Atlas cluster and database in `MONGODB_URI`.
3. Create or verify a dedicated least-privilege database user.
4. In Atlas Network Access, allow the Render deployment network (or Atlas `0.0.0.0/0` only temporarily while diagnosing, then restrict if possible).
5. Confirm the URI database name and credentials are correct.

## CORS

Set `FRONTEND_URL` on Render to the exact Vercel origin. Include `https://` and omit trailing slash and path. If Vercel preview deployments are used, add each allowed origin comma-separated. Render also needs to be redeployed after environment changes.

## Local development

From `frontend`, use:

```powershell
npm install
npm run dev
```

`frontend/.env.example` can be copied to `frontend/.env.local` and contains `VITE_API_URL=/api`. The Vite development server proxies `/api` to `http://localhost:5000`.

From `backend`:

```powershell
npm install
npm start
```

Copy `backend/.env.example` to `backend/.env`, then supply real local/development values. The backend listens on `0.0.0.0:$PORT`, with fallback port `5000`.

## Verification checklist

- Run `npm run build` in `frontend`.
- Start the backend and request `/api/health`.
- Confirm Vercel's API requests reach the Render `/api/...` routes.
- Test login/logout, dashboard, and CRUD modules.
- Test nested/hash-route refresh behavior.
- Test data isolation with at least two users and organizations without deleting or overwriting existing records.
- Search the generated `frontend/dist` for MongoDB URIs, passwords, `SESSION_SECRET`, and JWT/session secrets.
- Confirm `/api/health` reports database state and no credentials.
