# Clean Code Rules — HookLab

1. **Strict TypeScript:**
   - Bật `strict: true`, `noUncheckedIndexedAccess: true`.
   - **Cấm tuyệt đối** sử dụng `any` (dùng `unknown` kết hợp Zod parse hoặc type guard nếu cần).
   - Không dùng `@ts-ignore` hoặc `@ts-nocheck`.

2. **Env Validation Fail-Fast:**
   - Cả `apps/api` và `apps/web` phải validate toàn bộ biến môi trường qua Zod schema khi khởi động.
   - Thiếu hoặc sai định dạng biến bắt buộc -> in rõ lỗi và thoát ngay (`process.exit(1)`), không dùng fallback ngầm cho credentials/URL production.

3. **Naming Conventions:**
   - Files/Folders: `kebab-case` (ví dụ: `sse-hub.service.ts`, `use-sse-stream.ts`).
   - Classes/Components/Types/Interfaces: `PascalCase`.
   - Variables/Functions/Hooks: `camelCase`.
   - Constants/Error Codes/Enums: `UPPER_SNAKE_CASE`.
   - DB Tables/Columns (PostgreSQL): `snake_case` (Drizzle schema map sang `camelCase` trong TS).

4. **Tái sử dụng & Modularity:**
   - Tách logic lặp lại thành shared helper/hook/service. Không copy-paste logic validation hay fetch headers.
   - Tập trung toàn bộ Motion presets tại `apps/web/src/components/motion/presets.ts`.

5. **Chuẩn hóa Error Handling:**
   - Backend sử dụng `AppException(errorCode, message, details)` kết hợp `GlobalExceptionFilter` trả về đúng format `{ code, message, details, timestamp }`.
   - Frontend bắt lỗi dựa trên `error.code` từ `@hooklab/shared`, không hardcode so sánh chuỗi `message` tiếng Anh.

6. **i18n & Raw Data Integrity:**
   - Toàn bộ UI copy phải đi qua `next-intl` (`messages/vi.json`, `messages/en.json`) với strict TypeScript key checking.
   - **Cấm** dịch hoặc biến đổi nội dung raw của webhook (headers, JSON body, URL path).
