# Castwave

Multistreaming SaaS built with Next.js (App Router), Drizzle ORM, Postgres, MediaMTX, ffmpeg, and pg-boss.

## Local Development

1. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Generate a 32-byte base64 encryption key:
   ```bash
   openssl rand -base64 32
   ```

2. Start Postgres, MediaMTX, and the worker:
   ```bash
   docker compose -f infra/docker-compose.yml up -d
   ```
   Or run Postgres + MediaMTX locally and start the worker with:
   ```bash
   pnpm dev:worker
   ```

3. Initialize the database schema and seed plans:
   ```bash
   pnpm db:migrate
   pnpm db:seed
   ```

4. Start the web app:
   ```bash
   pnpm dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm e2e
```
