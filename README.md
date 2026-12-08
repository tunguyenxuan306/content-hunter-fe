# Content Hunter frontend

Next.js App Router frontend for the Content Hunter workflow. The API is reached through the rewrite in `next.config.ts`.

## Deploy on Vercel

Import the frontend repository as a Next.js project. Set `API_INTERNAL_URL` to the public HTTPS origin of the Render API service, without a trailing slash, then deploy. The app routes `/api/*` requests through this origin. After Vercel assigns the project its `.vercel.app` hostname, add that origin to the backend's `FRONTEND_BASE_URL` and `CORS_ORIGINS` settings.

## Run locally

```powershell
npm ci
npm run dev
```

The frontend expects the backend at `http://localhost:8000` unless `API_INTERNAL_URL` is set.
