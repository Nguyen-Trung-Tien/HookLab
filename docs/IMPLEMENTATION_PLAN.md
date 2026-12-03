# Implementation Plan — HookLab (4 Phases Vertical Slice)

> **Nguyên tắc thực thi:** Mỗi Phase là một Vertical Slice hoàn chỉnh (có thể chạy & kiểm chứng end-to-end). Cuối mỗi Phase bắt buộc vượt qua **Quality Gate**: `pnpm typecheck && pnpm lint && pnpm build` pass 100%.

---

## Phase 0: Monorepo Foundation & Shared Contract
**Mục tiêu:** Dựng khung Monorepo (`pnpm` + `Turborepo`), build thành công `@hooklab/shared` (dual-build), kết nối PostgreSQL + Drizzle migrations + Seed data.

### Backend & Shared Tasks
- [ ] Khởi tạo `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, ESLint + Prettier config.
- [ ] Xây dựng `packages/shared` (`tsup` dual-build `cjs` + `esm` + `.d.ts`):
  - `error-codes.ts`: 11 Error Codes chuẩn.
  - `rbac.ts`: Role enum (`OWNER`, `EDITOR`, `VIEWER`) + `PERMISSION_MATRIX`.
  - `schemas/*.ts`: Zod schemas cho Endpoints, Mock Rules, Captured Requests, Replay.
- [ ] Khởi tạo `apps/api` (NestJS 11 + Fastify Adapter):
  - Env Zod validation fail-fast tại `env.ts`.
  - Drizzle ORM schema cho 7 bảng + 3 Index chiến lược + Migration + Seed script (`3 users`, `1 workspace`, `3 members`, `2 endpoints`, `2 mock_rules`).
  - `GlobalExceptionFilter`, `DemoAuthGuard`, `RbacGuard`, `GET /api/health`, `GET /api/auth/me`.

### Frontend Tasks
- [ ] Khởi tạo `apps/web` (Next.js App Router, React 19, Tailwind v4, `shadcn/ui`, `next-intl` với `vi.json`/`en.json`).
- [ ] Thiết lập `TanStack Query v5` Provider, `Zustand` UI Store (`demoRole`, layout state), API client tự động gắn `x-demo-role`.
- [ ] Dựng khung IDE Layout `h-dvh overflow-hidden` (Topbar, Sidebar, Stream, Inspector placeholder) + Role Switcher + Language Switcher (`NEXT_LOCALE`).

### Quality Gate Phase 0
- `pnpm --filter @hooklab/shared build` xuất đủ `.cjs`, `.mjs`, `.d.ts`.
- `pnpm typecheck && pnpm lint && pnpm build` pass 100%.

---

## Phase 1: Endpoint Management & Wildcard Ingest + Live SSE Stream
**Mục tiêu:** Tạo endpoint, bắn webhook thật vào `/m/:slug/*` và thấy request nhảy real-time trên UI.

### Backend Tasks
- [ ] `EndpointsModule` (Controller -> Service -> Repository): CRUD `/api/endpoints`, check trùng `slug` (`409 CONFLICT`), RBAC từng action.
- [ ] `IngestModule`: Custom Fastify raw body parser (`<= 1MB`, trả `413 PAYLOAD_TOO_LARGE` nếu vượt), `ALL /m/:slug` và `ALL /m/:slug/*`, safe `JSON.parse` giữ `body_raw` khi lỗi cú pháp, `@nestjs/throttler` (`120 req/m/IP`).
- [ ] `StreamModule`: `SseHubService` (RxJS `Subject` per endpoint, in-memory ring buffer 50 events cho `Last-Event-ID`, `heartbeat` mỗi 15s, `finalize()` cleanup) + `GET /api/stream/endpoints/:id`.
- [ ] `RequestsModule`: `GET /api/endpoints/:id/requests` (Cursor-based Pagination), `GET /api/requests/:id`, `DELETE /api/endpoints/:id/requests`.

### Frontend Tasks
- [ ] Sidebar danh sách Endpoints + Modal tạo/sửa/xóa/bật-tắt Endpoint (ẩn nút theo RBAC).
- [ ] `useSSEStream` hook đẩy `request.captured` vào TanStack Query cache (Ring Buffer 200 items + dedup theo `id`).
- [ ] Middle Pane dùng `@tanstack/react-virtual` + `presets.ts` flash animation + Connection status dot.
- [ ] Right Inspector: Header metadata, Copy as cURL, CodeMirror 6 hiển thị `body_json` / `body_raw`, Tabs (`Body`, `Headers`, `Query`).

### Quality Gate Phase 1
- Test thực tế: `curl` gửi JSON hợp lệ, JSON lỗi cú pháp, và payload > 1MB vào `/m/:slug/test`.
- `pnpm typecheck && pnpm lint && pnpm build` pass 100%.

---

## Phase 2: Dynamic Mock Rules & Deep Search JSONB & JSON Diff
**Mục tiêu:** Giả lập phản hồi động có độ trễ với LRU Cache, tìm kiếm sâu trong JSONB và so sánh diff 2 request.

### Backend Tasks
- [ ] `MockRulesModule`: CRUD `/api/endpoints/:id/rules` & `/api/rules/:ruleId` (validate `delay_ms <= 10000`, `priority`).
- [ ] Tích hợp `lru-cache` (TTL 60s) vào `IngestService` + invalidate cache ngay khi rule thay đổi.
- [ ] Nâng cấp `RequestsRepository`: filter theo `method`, `status`, `q`, và `jsonQuery` sử dụng Partial GIN Index trên `body_json`.

### Frontend Tasks
- [ ] UI quản lý Mock Rules (Drawer/Tab): tạo/sửa/xóa/toggle rule, hiển thị badge `matched_rule` trên từng request.
- [ ] Thanh Search + Deep Search JSONB (`/`) trên Middle Pane.
- [ ] Tab `Diff` trong Right Inspector: chọn 2 request bất kỳ để so sánh JSON Diff side-by-side.
- [ ] Hoàn thiện Keyboard Shortcuts (`J`/`K`, `R`, `/`, `Esc`).

### Quality Gate Phase 2
- `EXPLAIN ANALYZE` xác nhận query `jsonQuery` dùng `idx_captured_requests_body_json_gin`.
- `pnpm typecheck && pnpm lint && pnpm build` pass 100%.

---

## Phase 3: Replay Engine (SSRF Guard + Retry), Retention Cron & Production Hardening
**Mục tiêu:** Replay/Forward request an toàn tuyệt đối, dọn dẹp dữ liệu 7 ngày không lock bảng, tối ưu hiệu năng.

### Backend Tasks
- [ ] `ReplayModule`: `POST /api/requests/:id/replay` (`30 req/m/IP`), `GET /api/requests/:id/replays`.
- [ ] `SsrfGuardService`: DNS Lookup IPv4/IPv6 chặn Private/Loopback/Link-Local/Metadata IP + `redirect: 'manual'` (`422 SSRF_BLOCKED`).
- [ ] Retry Engine: Exponential Backoff 3 lần (`1s -> 2s -> 4s`) cho lỗi mạng / `5xx`, cập nhật `replay_logs`.
- [ ] `RetentionService` (Cron Job mỗi giờ): Xóa batch `5000` rows `expires_at < NOW()` qua index `idx_captured_requests_expires_at`.

### Frontend Tasks
- [ ] Replay Drawer (`R`): Chỉnh sửa `targetUrl`, `method`, `headers`, `body` (CodeMirror 6), bắn replay và hiển thị lỗi `SSRF_BLOCKED` rõ ràng.
- [ ] Tab `Replays`: Lịch sử `replay_logs` kèm `attempt_count`, `duration_ms`, response preview.
- [ ] Kiểm tra Hydration-safe timestamps, `prefers-reduced-motion`, Responsive Mobile Drawers.

### Quality Gate Phase 3 (Final)
- Verify `useSSEStream` + `@tanstack/react-virtual` chịu tải burst 500 req/s không lag DOM.
- Verify SSRF Guard chặn `127.0.0.1`, `169.254.169.254`, và `302` redirect nội bộ.
- `pnpm typecheck && pnpm lint && pnpm build` pass 100%.
