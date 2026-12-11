# Sumé Web (PWA)

Next.js App Router client for the Sumé PWA. Runs on **port 3001**; the NestJS
API keeps port 3000.

## Scripts

```bash
npm run dev --workspace web    # next dev on http://localhost:3001
npm run build --workspace web  # production build
npm run lint --workspace web   # ESLint (flat config)
npm run test --workspace web   # Vitest + React Testing Library
npm run icons --workspace web  # regenerates public/icons/*.png
```

Environment variables (see the root `.env.example`):

- `NEXT_PUBLIC_API_URL` — API base URL, including `/api/v1`.
- `NEXT_PUBLIC_MAP_FALLBACK_LAT` / `NEXT_PUBLIC_MAP_FALLBACK_LNG` — Parauapebas
  coordinates used when geolocation is denied or unavailable.

Next.js loads `.env` files from `apps/web`, not from the monorepo root. The
defaults already point at `http://localhost:3000/api/v1`, so local development
works without extra files; to override, create `apps/web/.env.local` with the
`NEXT_PUBLIC_*` values from the root `.env.example`. Deployment environments
should inject the variables directly.

The API CORS origin is `WEB_ORIGIN`; set it to `http://localhost:3001` so the
refresh cookie is accepted.

## Structure

```text
src/app/          App Router routes, layout and global tokens
src/components/   UI kit, layout shell, auth forms, PWA registrar
src/lib/          Auth session/roles, shared utilities (Dexie/H3 come next)
src/services/     Single API client and typed service wrappers
src/test/         Vitest setup
```

## Design tokens

`src/app/globals.css` is the single source of truth for color. Use semantic
Tailwind utilities (`bg-primary`, `text-muted`, `border-default`) or the CSS
variables; never hard-code a hex value in a component.

## PWA decision

The service worker is **hand-written** at `public/sw.js` instead of a Next
plugin:

- Precaches the offline shell (`/offline`), manifest and icons.
- Serves navigations network-first with the offline fallback.
- Caches hashed `/_next/static/*` assets cache-first.
- Never caches `/api/*`; offline sample data lives in IndexedDB and syncs
  through the idempotent batch endpoint.

Registration happens only in production builds (`ServiceWorkerRegistrar`), so
local development is never served stale bundles.
