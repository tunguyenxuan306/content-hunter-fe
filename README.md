# Content Hunter frontend

Next.js App Router frontend for the Content Hunter workflow. The API is reached through the rewrite in `next.config.ts`.

## Deploy on Vercel

Import `tunguyenxuan306/content-hunter-fe` as a Next.js project with the repository root as Vercel's Root Directory. Set `API_INTERNAL_URL=https://content-hunter-be.onrender.com`, without a trailing slash, then deploy. The production build also falls back to that Render origin if the variable is omitted. The app routes `/api/*` through this origin. The matching backend Blueprint sets `FRONTEND_BASE_URL` and `CORS_ORIGINS` to `https://content-hunter-fe.vercel.app`.

## Run locally

```powershell
npm ci
npm run dev
```

The frontend expects the backend at `http://localhost:8000` unless `API_INTERNAL_URL` is set.
