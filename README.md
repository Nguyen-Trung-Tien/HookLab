# HookLab

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Turborepo](https://img.shields.io/badge/Turborepo-2.3-EF4444?logo=turborepo&logoColor=white)](https://turborepo.com/)
[![pnpm](https://img.shields.io/badge/pnpm-9-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)

**HookLab** is a production-ready **Webhook Inspector & API Mock Sandbox** built as a `pnpm` + `Turborepo` monorepo. Create isolated webhook endpoints in seconds, inspect incoming HTTP traffic in real time over Server-Sent Events (SSE), configure dynamic mock rules with artificial latency, deep-search JSONB payloads, compare request diffs, and replay requests safely with SSRF protection.

---

## Key Features

- **Wildcard Webhook Ingest (`ALL /m/:slug` & `/m/:slug/*`):** Preserves raw payloads (`<= 1MB`, returning `413 PAYLOAD_TOO_LARGE` above limit) even on malformed JSON, rate-limited at `120 req/min/IP`.
- **Real-Time Live Stream (SSE):** RxJS `SseHubService` on `GET /api/stream/endpoints/:id` with `15s` heartbeats, `Last-Event-ID` ring buffer (`50` events), and `@tanstack/react-virtual` UI (`200`-item ring buffer, `60fps` burst handling).
- **Dynamic Mock Rules:** Priority-ordered matching (`method`, `path` pattern, headers) with `lru-cache` (`60s` TTL, instant invalidation) and configurable `delayMs` (`0–10000ms`).
- **Deep Search JSONB & Diff:** Cursor-based pagination (`created_at|id`), Partial GIN Index queries (`key.path=val` or JSON object), and side-by-side / inline JSON Diff.
- **SSRF-Safe Replay Engine:** DNS lookup blocking loopback, RFC1918 private, link-local/metadata (`169.254.0.0/16`), CGNAT, and ULA ranges; `redirect: 'manual'`; exponential backoff retries (`1s -> 2s -> 4s`); rate-limited at `30 req/min`.
- **IDE Workspace UI:** `h-dvh` 3-pane layout with per-pane `ErrorBoundary`, keyboard shortcuts (`J`/`K`, `R`, `/`, `Esc`), Dark/Light theme, RBAC role switcher (`OWNER`/`EDITOR`/`VIEWER`), and `vi`/`en` i18n (`next-intl`).
- **Automated Retention:** Hourly cron job deleting expired requests (`RETENTION_DAYS`, default `7`) in `5000`-row batches.

---

## Architecture & Tech Stack

```text
hooklab/
├── apps/
│   ├── api/                 # @hooklab/api · NestJS 11 (Fastify), Drizzle ORM, SSE Hub, SSRF Replay
│   └── web/                 # @hooklab/web · Next.js 15 (App Router), React 19, Tailwind v4, CodeMirror
├── packages/
│   └── shared/              # @hooklab/shared · Zod schemas, Error Codes, RBAC matrix (tsup dual-build)
├── docs/                    # Architecture, PRD, API Contract, DB Schema, Design System
├── docker-compose.yml       # Local PostgreSQL 16 service
└── render.yaml              # Render Docker deployment blueprint for @hooklab/api
```

| Layer                          | Technologies                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| **Backend (`@hooklab/api`)**   | NestJS 11, Fastify 5, Drizzle ORM, PostgreSQL 16, RxJS, `lru-cache`, `@nestjs/throttler`, `@nestjs/schedule`  |
| **Frontend (`@hooklab/web`)**  | Next.js 15, React 19, Tailwind CSS v4, TanStack Query & Virtual, Zustand, CodeMirror 6, Radix UI, `next-intl` |
| **Shared (`@hooklab/shared`)** | Zod 3, `tsup` (CJS/ESM dual-build), shared DTOs, error codes, RBAC permission matrix                          |
| **Tooling & QA**               | `pnpm` Workspaces, Turborepo, TypeScript 5.7, Vitest, ESLint 9, Prettier                                      |

---

## Quick Start (Local)

### Prerequisites

- Node.js `>= 20.0.0`
- `pnpm >= 9.0.0`
- Docker (for local PostgreSQL 16)

### 1. Start PostgreSQL & Install Dependencies

```bash
docker compose up -d
pnpm install
```

### 2. Configure Environment Variables

Copy the example environment files for both apps:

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

Send a webhook to the seeded `stripe-webhooks` endpoint (or any slug you create in the UI):

```bash
curl -X POST 'http://localhost:3001/m/stripe-webhooks/charge' \
  -H 'Content-Type: application/json' \
  -d '{"event":"payment.succeeded","amount":5000}'
```

---

## Environment Variables

### Backend (`apps/api/.env`)

| Variable             | Local Default                                           | Description                                                     |
| -------------------- | ------------------------------------------------------- | --------------------------------------------------------------- |
| `NODE_ENV`           | `development`                                           | Runtime environment (`development` \| `production`)             |
| `PORT`               | `3001`                                                  | API listening port                                              |
| `DATABASE_URL`       | `postgresql://postgres:password@localhost:5432/hooklab` | PostgreSQL connection string (`?sslmode=require` in production) |
| `ALLOWED_ORIGINS`    | `http://localhost:3000`                                 | Comma-separated allowed CORS origins                            |
| `ALLOW_LOCAL_REPLAY` | `false`                                                 | Keep `false` in production (enforces SSRF IP blocklist)         |
| `RETENTION_DAYS`     | `7`                                                     | Days before captured requests are purged by cron                |

### Frontend (`apps/web/.env.local`)

| Variable              | Local Default           | Description                                      |
| --------------------- | ----------------------- | ------------------------------------------------ |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | Public URL of the NestJS API (no trailing slash) |

---

## API Overview & RBAC

REST endpoints are served under `/api/*` and use `x-demo-role` (`OWNER` | `EDITOR` | `VIEWER`, defaulting to `OWNER` in dev) and optional `x-workspace-id` headers for workspace/role context. Wildcard ingest routes `/m/:slug` and `/m/:slug/*` are public.

| Area                  | Endpoints                                                                                | Allowed Roles               |
| --------------------- | ---------------------------------------------------------------------------------------- | --------------------------- |
| **Health & Auth**     | `GET /api/health` (public), `GET /api/auth/me`, `GET /api/workspaces`                    | `OWNER`, `EDITOR`, `VIEWER` |
| **Endpoints**         | `GET /api/endpoints`, `GET /api/endpoints/:id`                                           | `OWNER`, `EDITOR`, `VIEWER` |
|                       | `POST /api/endpoints`, `PATCH /api/endpoints/:id`                                        | `OWNER`, `EDITOR`           |
|                       | `DELETE /api/endpoints/:id`                                                              | `OWNER`                     |
| **Mock Rules**        | `GET /api/endpoints/:id/rules`                                                           | `OWNER`, `EDITOR`, `VIEWER` |
|                       | `POST /api/endpoints/:id/rules`, `PATCH /api/rules/:ruleId`, `DELETE /api/rules/:ruleId` | `OWNER`, `EDITOR`           |
| **Requests & Search** | `GET /api/endpoints/:id/requests`, `GET /api/requests/:id`                               | `OWNER`, `EDITOR`, `VIEWER` |
|                       | `DELETE /api/endpoints/:id/requests`                                                     | `OWNER`                     |
| **Replay**            | `GET /api/requests/:id/replays`                                                          | `OWNER`, `EDITOR`, `VIEWER` |
|                       | `POST /api/requests/:id/replay`                                                          | `OWNER`, `EDITOR`           |
| **Live Stream (SSE)** | `GET /api/stream/endpoints/:id`                                                          | `OWNER`, `EDITOR`, `VIEWER` |
| **Wildcard Ingest**   | `ALL /m/:slug`, `ALL /m/:slug/*`                                                         | Public                      |

For full request/response Zod schemas, cursor pagination envelopes, and standardized error codes (`VALIDATION_ERROR`, `SSRF_BLOCKED`, `ENDPOINT_INACTIVE`, `PAYLOAD_TOO_LARGE`, etc.), see [docs/API_CONTRACT.md](docs/API_CONTRACT.md).

---

## Scripts & Quality Checks

### Root Workspace Commands

| Command            | Description                                                                            |
| ------------------ | -------------------------------------------------------------------------------------- |
| `pnpm dev`         | Start all apps in watch/dev mode via Turborepo                                         |
| `pnpm build`       | Build `@hooklab/shared`, `@hooklab/api`, and `@hooklab/web`                            |
| `pnpm typecheck`   | Run TypeScript type-checking across all workspaces                                     |
| `pnpm lint`        | Run ESLint across all workspaces                                                       |
| `pnpm test`        | Run Vitest unit tests (`safe-json-parser`, `mock-rules.service`, `ssrf-guard.service`) |
| `pnpm format`      | Format codebase with Prettier                                                          |
| `pnpm db:generate` | Generate Drizzle SQL migrations from schema                                            |
| `pnpm db:migrate`  | Apply database migrations                                                              |
| `pnpm db:seed`     | Seed default users, workspace, `stripe-webhooks` & `github-webhooks` endpoints         |

### Verification Pipeline

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
node .agents/skills/hooklab-next-ide-ui/scripts/check-i18n-keys.mjs
```

---

## Production Deployment

### 1. Database — Neon (PostgreSQL)

1. Create a Neon project and copy the connection string (`?sslmode=require`).
2. Run migrations from your local machine or CI against Neon:
   ```bash
   DATABASE_URL="postgresql://..." pnpm db:migrate
   ```

### 2. Backend API — Render (`apps/api`)

Deploy using [render.yaml](render.yaml) (Docker runtime via `apps/api/Dockerfile` with `turbo prune` + `pnpm deploy`) and configure:

- `NODE_ENV=production`
- `PORT=3001`
- `DATABASE_URL=postgresql://...?sslmode=require`
- `ALLOWED_ORIGINS=https://your-app.vercel.app`
- `ALLOW_LOCAL_REPLAY=false`
- `RETENTION_DAYS=7`

Health check path: `/api/health`.

### 3. Frontend Web — Vercel (`apps/web`)

1. Import the repository in Vercel and set **Root Directory** to `apps/web`.
2. Set `NEXT_PUBLIC_API_URL` to your public Render API URL (no trailing slash).

---

## Documentation

- [Product Requirements (PRD)](docs/PRD.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [API Contract & Error Codes](docs/API_CONTRACT.md)
- [Database Schema & Indexes](docs/DB_SCHEMA.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
