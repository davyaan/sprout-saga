# Sprout Saga — React PWA Frontend

React + Vite + TypeScript Progressive Web App backed by self-hosted Convex (see [ADR-0006](../docs/adr/0006-react-pwa-and-self-hosted-convex.md)).

## Development

```bash
cp .env.example .env.local   # set VITE_CONVEX_URL=http://localhost:3210
npm install
npm run dev
```

Or run everything (Postgres 17, MinIO S3, self-hosted Convex, Dashboard, React PWA) via `docker compose up` from the repo root.

## Convex bindings

`tsconfig.app.json` and `vite.config.ts` map `@convex/*` to `../backend/convex/*`, so once `npx convex dev` / `npx convex codegen` has generated `backend/convex/_generated/api.ts`, import typed references directly from `@convex/_generated/api`.
