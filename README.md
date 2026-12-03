# HookLab

**HookLab** là nền tảng **Webhook Inspector & API Mock Sandbox** chuẩn Production (V2), cho phép developer tạo các HTTP endpoint giả lập trong vài giây, quan sát request đến theo thời gian thực qua Server-Sent Events (SSE), cấu hình Dynamic Mock Rules theo độ ưu tiên, và thực hiện Replay/Forward request an toàn với cơ chế chống SSRF và Exponential Backoff.

---

## Tech Stack (LTS)

- **Monorepo:** `pnpm` + `Turborepo` (`apps/api`, `apps/web`, `packages/shared`)
- **Shared Contract (`@hooklab/shared`):** TypeScript 5.x + Zod + `tsup` (dual-build `cjs` + `esm` + `.d.ts`)
- **Backend (`apps/api`):** NestJS 11 (Fastify Adapter), PostgreSQL 16+, Drizzle ORM, `@nestjs/throttler`, `lru-cache`, `RxJS`
- **Frontend (`apps/web`):** Next.js 15/16 (App Router), React 19, Tailwind CSS v4, `shadcn/ui` (Radix), TanStack Query v5, `@tanstack/react-virtual`, Zustand, CodeMirror 6, `motion`, `lucide-react`, `next-intl` (`vi` / `en`)

---

## Cấu trúc Tài liệu (`docs/`)

| Tài liệu | Mô tả |
| --- | --- |
| [PRD.md](./docs/PRD.md) | Mục tiêu sản phẩm, Personas, Ma trận RBAC, Quick Switch Role (v1), Functional & Non-Functional Requirements |
| [ARCHITECTURE.md](./docs/ARCHITECTURE.md) | Kiến trúc Monorepo, BE 3 lớp, FE 3 loại State, 3 sơ đồ luồng cốt lõi & Checklist 7 lỗi ngầm |
| [DB_SCHEMA.md](./docs/DB_SCHEMA.md) | ERD & đặc tả 7 bảng PostgreSQL (Drizzle ORM), chiến lược Indexing, Transaction & Seed data |
| [API_CONTRACT.md](./docs/API_CONTRACT.md) | REST API Endpoints, Wildcard Ingest `/m/:slug/*`, SSE Stream, Global Error Format & Error Codes |
| [DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md) | Modern Technical Minimalism (Dark-first), IDE Layout `h-dvh`, Keyboard Shortcuts, Motion & i18n |
| [IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md) | Lộ trình triển khai 4 Phases theo Vertical Slice & Quality Gate bắt buộc |

---

## AI Agent Governance (`.agents/`)

- **Rules (`.agents/rules/`):**
  - [`00-architecture.md`](./.agents/rules/00-architecture.md)
  - [`01-clean-code.md`](./.agents/rules/01-clean-code.md)
  - [`02-security-perf.md`](./.agents/rules/02-security-perf.md)
- **Skills (`.agents/skills/`):**
  - `hooklab-shared-contract` — Dual-build `tsup`, Zod schemas, Error Codes, RBAC
  - `hooklab-nest-drizzle` — NestJS 11 Fastify 3 lớp, Drizzle transactions, Cursor pagination, Partial GIN index
  - `hooklab-sse-replay-security` — SSE Hub + Heartbeat 15s + `finalize()`, SSRF DNS Guard, Retry
  - `hooklab-next-ide-ui` — IDE layout `h-dvh`, `@tanstack/react-virtual` + Ring Buffer 200, Motion, `next-intl`
