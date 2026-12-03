# Architecture Rules — HookLab

1. **Ranh giới Monorepo (`apps/api`, `apps/web`, `packages/shared`):**
   - **Cấm tuyệt đối** `apps/api` và `apps/web` import trực tiếp source code hoặc relative path của nhau.
   - Mọi Zod Schema, DTO Type, Error Code (`VALIDATION_ERROR`, `SSRF_BLOCKED`, ...), và `PERMISSION_MATRIX` dùng chung phải nằm trong `@hooklab/shared` (`packages/shared`).

2. **Quy tắc `tsup` Dual-Build cho `@hooklab/shared`:**
   - `packages/shared` bắt buộc build qua `tsup` xuất đồng thời `cjs` (`.cjs`), `esm` (`.mjs`), và `.d.ts`.
   - Không dùng top-level await hoặc các API chỉ có ở ESM-only trong `packages/shared` để tránh lỗi `ERR_REQUIRE_ESM` khi NestJS nạp module.

3. **Kiến trúc Backend 3 lớp (`Controller` -> `Service` -> `Repository`):**
   - `Controller`: Chỉ parse HTTP params/body (qua `ZodValidationPipe`), kiểm tra `@Roles(...)`, gọi `Service`, và trả về DTO. Cấm viết SQL/Drizzle hoặc business logic trong Controller.
   - `Service`: Chứa business logic, quản lý `lru-cache`, `SseHubService`, `SsrfGuardService`, và ranh giới `db.transaction(...)`.
   - `Repository`: Chỉ chứa Drizzle ORM queries, Cursor-based pagination, và batch delete. Không ném `HttpException` trực tiếp từ Repository.

4. **Kiến trúc Frontend tách biệt 3 loại State:**
   - **Server State:** Quản lý bằng **TanStack Query v5**.
   - **Live Stream State:** Quản lý bằng hook `useSSEStream`, đẩy event vào TanStack Query cache theo **Ring Buffer tối đa 200 items** và **deduplicate theo `id`**.
   - **UI State:** Quản lý bằng **Zustand** (`selectedRequestId`, `diffTargetIds`, `isReplayDrawerOpen`, `demoRole`, tab state). **Cấm** lưu server list/entities vào Zustand.

5. **Single Source of Truth (7 Bảng DB):**
   - Tên 7 bảng phải khớp chính xác `docs/DB_SCHEMA.md`: `users`, `workspaces`, `workspace_members`, `endpoints`, `mock_rules`, `captured_requests`, `replay_logs`.
