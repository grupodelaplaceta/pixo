# PIXO

PIXO is a next-generation, browser-based UGC gaming platform. Play, create, customize, trade and socialize — all in the browser.

> ⚠️ PIXO is an original concept and codebase. It is **not** affiliated with, endorsed by, or derived from Roblox Corporation. No Roblox trademarks, assets, characters, logos or code are used.

## Stack

- **Frontend:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS
- **3D:** Three.js · WebGL (WebGPU-ready) · Rapier (physics via `@dimforge/rapier3d-compat`)
- **State:** Zustand
- **Data:** Local persistence layer with a clean repository interface, designed to be swapped for Supabase/PostgreSQL later (see `src/lib/db/`).

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000

Demo account (auto-seeded): `Nova` / `pixo123`

## Deploying to Vercel

PIXO is a standard Next.js app, so Vercel auto-detects it:

1. Push this repo to GitHub (done).
2. In Vercel: **Add New → Project → import `grupodelaplaceta/pixo`**.
3. Framework preset **Next.js** (auto-detected) — build `npm run build`, output `.next`.
4. Deploy. No environment variables are required for the demo (data layer is local until Supabase is connected).

> The 3D engine uses WebGL + Rapier (WASM), which work fine in Vercel's build/runtime.

## Phases

1. ✅ Landing, auth, home, navigation, profiles, experiences, **Urbania** playable demo
2. ✅ Avatar, inventory, marketplace, Pixos wallet (simulated economy)
3. ✅ Friends, notifications, creator hub
4. ✅ PIXO Studio (web 3D editor with save/publish)
5. 🔜 Real multiplayer, creator economy, advanced moderation, scale-out

## Architecture

- `src/lib/engine/` — engine-agnostic 3D + physics engine (entity/component system, script API, third-person controller)
- `src/lib/db/` — data layer (types, seed, repository). Replace `localAdapter` with a Supabase adapter later.
- `src/lib/store/` — Zustand client stores
- `src/components/` — UI + Three.js mount points
- `src/app/` — routes
