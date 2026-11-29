# Architecture

- **App:** TanStack Start (Vite) on Vercel/Nitro — serverless, globally load-balanced.
- **Data:** Supabase Postgres + Auth + Storage; RLS on all public tables.
- **Cache/state:** no in-process session store; Redis (Upstash) for rate limits/breakers.
- **Admin:** secret path rewrite in `src/server.ts` → `/internal-admin` routes.
- **Scaling:** horizontal via serverless; keep functions stateless; files in Storage only.
- **Graceful shutdown:** N/A on Vercel serverless; see [`deploy/Dockerfile.selfhost`](../deploy/Dockerfile.selfhost) for self-host SIGTERM handling (kept out of repo root so Vercel does not treat the project as a Docker deploy).
