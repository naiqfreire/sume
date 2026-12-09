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
npm run api:dev    # http://localhost:3000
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

## Environment and secrets

- `.env` is local-only and ignored by Git.
- `.env.example` holds placeholder values and is safe to commit.
- Change `POSTGRES_*` and `DATABASE_URL` together if you use different
  credentials or a non-default port.

## Tests

```bash
npm test
```

The API unit and e2e suites run on Vitest and mock Prisma, so they do not need
Docker. The live database path is verified with `npm run db:up` plus the
`/health` endpoint.

## Troubleshooting

- **`docker` cannot find the daemon on WSL**: start Docker Desktop and wait for
  the engine before running `npm run db:up`.
- **npm warns that `prisma` install scripts are not covered by `allowScripts`**:
  `prisma generate` and `prisma migrate` work without approving them. If a
  future Prisma release blocks on the engines script, run
  `npm install-scripts approve prisma @prisma/engines`.
