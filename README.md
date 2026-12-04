# HookLab

**HookLab** is a production-ready **Webhook Inspector & API Mock Sandbox** built as a `pnpm` + `Turborepo` monorepo. Create isolated webhook endpoints in seconds, inspect incoming HTTP traffic in real time over Server-Sent Events (SSE), configure dynamic mock rules with artificial latency, deep-search JSONB payloads, compare request diffs, and replay requests safely with SSRF protection.

---

## Architecture

```text
hooklab/
├── apps/
│   ├── api/          # NestJS 11 (Fastify) · Drizzle ORM · PostgreSQL · SSE Hub · SSRF Replay
│   └── web/          # Next.js 15 (App Router) · React 19 · Tailwind v4 · TanStack Query & Virtual
├── packages/
│   └── shared/       # @hooklab/shared · Zod schemas, Error Codes, RBAC matrix (tsup dual-build)
├── docker-compose.yml
└── render.yaml
```

### Key Features

- **Wildcard Webhook Ingest (`ALL /m/:slug` & `/m/:slug/*`):** Preserves raw payloads (`<= 1MB`, `413 PAYLOAD_TOO_LARGE` above limit) even on malformed JSON, rate-limited at `120 req/min/IP`.
- **Real-Time Live Stream (SSE):** RxJS `SseHubService` with `15s` heartbeats, `Last-Event-ID` ring buffer (`50` events), and `@tanstack/react-virtual` UI (`200`-item ring buffer, `60fps` burst handling).
- **Dynamic Mock Rules:** Priority-ordered matching (`method` + `path` pattern) with `lru-cache` (`60s` TTL, instant invalidation) and configurable `delay_ms` (`0–10000ms`).
- **Deep Search JSONB & Diff:** Cursor-based pagination, Partial GIN Index queries (`key.path=val` or JSON object), and side-by-side / inline JSON Diff.
- **SSRF-Safe Replay Engine:** DNS lookup blocking loopback, RFC1918 private, link-local/metadata (`169.254.0.0/16`), CGNAT, and ULA ranges; `redirect: 'manual'`; exponential backoff retries (`1s -> 2s -> 4s`).
- **IDE Workspace UI:** `h-dvh` 3-pane layout with per-pane `ErrorBoundary`, keyboard shortcuts (`J`/`K`, `R`, `/`, `Esc`), Dark/Light theme, RBAC role switcher (`OWNER`/`EDITOR`/`VIEWER`), and `vi`/`en` i18n (`next-intl`).
- **Automated Retention:** Hourly cron job deleting expired requests (`RETENTION_DAYS`, default `7`) in `5000`-row batches.

---

## Quick Start (Local)

### Prerequisites
- Node.js `>= 20`
- `pnpm >= 9`
- Docker (for local PostgreSQL 16)

### 1. Start PostgreSQL & Install Dependencies

```bash
docker compose up -d
pnpm install
```

### 2. Configure Environment Variables

Copy the example environment files:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

### 3. Run Migrations, Seed & Start Dev Servers

```bash
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- **Web IDE:** `http://localhost:3000`
- **API Base:** `http://localhost:3001/api` (`GET /api/health`)

### 4. Quick Test (5 seconds)

Send a webhook to the seeded endpoint (or any slug you create in the UI):

```bash
curl -X POST 'http://localhost:3001/m/stripe-webhooks/charge' \
  -H 'Content-Type: application/json' \
  -d '{"event":"payment.succeeded","amount":5000}'
```

---

## Production Deployment

### 1. Database — Neon (PostgreSQL)
1. Create a Neon project and copy the pooled/direct connection string (`?sslmode=require`).
2. Run migrations from your local machine or CI against Neon:
   ```bash
   DATABASE_URL="postgresql://..." pnpm db:migrate
   ```

### 2. Backend API — Render (`apps/api`)
Deploy via `render.yaml` (Docker runtime using `apps/api/Dockerfile` with `turbo prune` + `pnpm deploy`) and configure:

| Variable | Example / Value | Description |
| --- | --- | --- |
| `NODE_ENV` | `production` | Runtime environment |
| `PORT` | `3001` | API listening port |
| `DATABASE_URL` | `postgresql://...?sslmode=require` | Neon PostgreSQL connection string |
| `ALLOWED_ORIGINS` | `https://your-app.vercel.app` | Comma-separated allowed CORS origins |
| `ALLOW_LOCAL_REPLAY` | `false` | Keep `false` in production (enforces SSRF blocklist) |
| `RETENTION_DAYS` | `7` | Days before captured requests are purged |

Health check path: `/api/health`.

### 3. Frontend Web — Vercel (`apps/web`)
1. Import the repository in Vercel and set **Root Directory** to `apps/web`.
2. Add environment variable:

| Variable | Example / Value | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://hooklab-api.onrender.com` | Public URL of the Render API (no trailing slash) |

---

## Quality Checks

```bash
pnpm typecheck && pnpm lint && pnpm build
node .agents/skills/hooklab-next-ide-ui/scripts/check-i18n-keys.mjs
```
