# AGENTS.md

## Cursor Cloud specific instructions

### Overview

This is **Visual Lunch Navi** (ビジュアルランチナビ), an Expo (React Native) mobile app for discovering nearby lunch spots through food photos. The backend is fully hosted on Supabase (PostgreSQL + PostGIS, Auth, Storage, Edge Functions).

### Services

| Service | How to start | Port | Notes |
|---------|-------------|------|-------|
| Expo dev server (web) | `npx expo start --web --port 8081` | 8081 | Main dev entry point |
| Local Supabase | `sudo supabase start` (from repo root) | 54321 (API), 54322 (DB), 54323 (Studio) | Requires Docker; runs PostgreSQL + PostGIS, Auth, Storage, Edge Functions |

### Environment variables

Copy `.env.example` to `.env` and fill in Supabase credentials. For local development with `supabase start`, use:

- `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY=<publishable key from supabase status>`

The publishable key is shown by `supabase status` under "Authentication Keys > Publishable".

### Key gotchas

- **ESLint is not installed or configured.** The `npm run lint` script references `eslint .` but ESLint is not in `devDependencies` and no `.eslintrc` config exists. Use `npx tsc --noEmit` for type checking instead.
- **Docker is required** for `supabase start`. The Supabase CLI orchestrates ~10 Docker containers (postgres, auth, storage, realtime, etc.). In Cloud Agent VMs, Docker needs `fuse-overlayfs` storage driver and `iptables-legacy`.
- **Supabase CLI must be installed separately** — it is not an npm dependency. Install via `curl` from GitHub releases (see [Supabase CLI docs](https://supabase.com/docs/guides/cli/getting-started)).
- **Migrations are applied automatically** by `supabase start` / `supabase db reset`. Seed data (demo restaurants and posts around Akihabara) is included.
- **Location permission in web mode**: The browser will prompt for geolocation. If denied or unavailable, the app falls back to demo data (Akihabara area).
- **No automated test framework** is configured in this repo. Validate changes via `npx tsc --noEmit` and manual testing in the browser.

### Standard commands

See `package.json` scripts and `README.md` for full details. Key commands:

- `npm install` — install dependencies
- `npx expo start --web` — start web dev server
- `npx tsc --noEmit` — TypeScript type check
- `sudo supabase start` / `sudo supabase stop` — manage local Supabase
