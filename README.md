# Disease Tracking & Heat Map (Monorepo)

## Prereqs

- Node.js 20+ (includes `npm`)
- PostgreSQL (local) or Docker Desktop (recommended)

## Setup

1. Install deps:
   - `npm install`
2. Start Postgres:
   - Docker: `docker compose up -d`
3. Env:
   - `cp apps/api/.env.example apps/api/.env`
   - `cp apps/web/.env.example apps/web/.env`
4. Migrate + seed:
   - `npm -w @dm/api run prisma:migrate`
5. Run (two terminals):
   - API: `npm -w @dm/api run build && npm -w @dm/api run dev`
   - Web: `npm -w @dm/web run dev`

## Default admin

- Email: `admin@example.com`
- Username: `admin`
- Password: `admin12345`

## Sample Japan data (100+ rows)

Seeds demo Areas/Cities/Disease Types/Locations and 120 published Reports in Japan:

- `npm -w @dm/api run prisma:seed:sample`

Re-running is safe: it only deletes sample rows where `remarks` starts with `[SAMPLE]` and locations where `osmPlaceId` starts with `sample-`.

## Sample UAE data (Dubai + Abu Dhabi, 500 rows)

Seeds demo Areas/Cities/Locations and 500 published Reports in Dubai/Abu Dhabi:

- `npm -w @dm/api run prisma:seed:sample:uae`

Re-running is safe: it only deletes rows where `remarks` starts with `[SAMPLE-UAE]` and locations where `osmPlaceId` starts with `uae-sample-`.
