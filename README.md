# Sumé

Agricultural soil-data governance PWA for the Carajás region (Pará, Brazil).
This repository is the full-stack TypeScript monorepo: NestJS API, Prisma +
PostgreSQL/PostGIS database, and the web client.

See [`SPEC.md`](./SPEC.md) for the technical specification.

## Prerequisites

- Node.js >= 22.12
- npm
- Docker

## Quick start

```bash
npm install
npm run db:up      # starts PostGIS and waits until healthy
npm run db:migrate # applies migrations (enables PostGIS)
npm run db:seed    # seeds the demo Admin and Field Agent users
npm run api:dev    # http://localhost:3000
npm run web:dev    # http://localhost:3001 (PWA)
```

Check the stack:

```bash
curl http://localhost:3000/health
```

```json
{
  "status": "ok",
  "database": { "status": "up", "postgis": "3.5 USE_GEOS=1 ..." },
  "timestamp": "2026-12-09T18:28:39.211Z"
}
```

If the database is unreachable the same endpoint returns `503`, even when the
API started while the container was down.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run setup` | Copies `.env.example` to `.env` if `.env` is missing |
| `npm run db:up` | Starts the PostGIS container and waits for healthy |
| `npm run db:down` | Stops the container |
| `npm run db:reset` | Drops the volume and starts a fresh container |
| `npm run db:generate` | Regenerates the Prisma client |
| `npm run db:migrate` | Generates the client and applies dev migrations |
| `npm run db:deploy` | Generates the client and applies migrations (no prompts) |
| `npm run db:seed` | Seeds the demo Admin and Field Agent users |
| `npm run api:dev` | NestJS API in watch mode |
| `npm run api:build` | Compiles the API |
| `npm run web:dev` | Next.js PWA on http://localhost:3001 |
| `npm run web:build` | Production build of the web app |
| `npm test` | Runs every workspace test suite (unit and e2e) |

## Environment and secrets

- `.env` is local-only and ignored by Git.
- `.env.example` holds placeholder values and is safe to commit.
- Change `POSTGRES_*` and `DATABASE_URL` together if you use different
  credentials or a non-default port.
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and the `DEMO_*` accounts are
  local MVP values only. Replace them before any real deployment.

## Tests

```bash
npm test
```

The API unit and e2e suites run on Vitest and mock Prisma, so they do not need
Docker. The live database path is verified with `npm run db:up` plus the
`/health` endpoint.

To run the live query-timeout regression test against the container, point
`TEST_DATABASE_URL` at it:

```bash
set -a; . ./.env; set +a
TEST_DATABASE_URL="$DATABASE_URL" npm test --workspace @sume/api
```

## Troubleshooting

- **`docker` cannot find the daemon on WSL**: start Docker Desktop and wait for
  the engine before running `npm run db:up`.
- **npm warns that `prisma` install scripts are not covered by `allowScripts`**:
  `prisma generate` and `prisma migrate` work without approving them. If a
  future Prisma release blocks on the engines script, run
  `npm install-scripts approve prisma @prisma/engines`.
