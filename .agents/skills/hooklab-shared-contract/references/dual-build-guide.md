# Dual-Build & Contract Reference — `@hooklab/shared`

## 1. Tại sao bắt buộc `tsup` Dual-Build?
- `apps/api` (NestJS 11) biên dịch sang CommonJS (`require()`).
- `apps/web` (Next.js 15/16 App Router) sử dụng ES Modules (`import`).
- Nếu `@hooklab/shared` chỉ xuất ESM -> NestJS văng `ERR_REQUIRE_ESM` khi chạy production.
- Nếu chỉ xuất CJS -> Next.js tree-shaking kém và lỗi với các thư viện ESM-only.

## 2. Danh sách 11 Error Codes chuẩn
`VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `ENDPOINT_INACTIVE`, `PAYLOAD_TOO_LARGE`, `RATE_LIMIT_EXCEEDED`, `SSRF_BLOCKED`, `REPLAY_TARGET_ERROR`, `INTERNAL_ERROR`.

## 3. Lưu ý `package.json` exports
- `"types"` phải đặt **đầu tiên** trong mỗi điều kiện của `"exports"`.
- `"import"` trỏ tới `./dist/index.mjs`, `"require"` trỏ tới `./dist/index.cjs`.
