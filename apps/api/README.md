# API

## Setup

1. Start Postgres:
   - `docker compose up -d`
2. Create `.env` from `.env.example`
3. Install deps at repo root:
   - `npm install`
4. Run migrations + seed:
   - `npm -w @dm/api run prisma:migrate`
5. Build + run:
   - `npm -w @dm/api run build`
   - `npm -w @dm/api run dev`

Health check: `GET /health`

### Seeded admin user

- Email: `admin@example.com`
- Username: `admin`
- Password: `admin12345`
