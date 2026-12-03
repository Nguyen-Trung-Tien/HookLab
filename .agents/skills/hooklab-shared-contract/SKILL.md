---
name: hooklab-shared-contract
description: Thiết kế và duy trì package @hooklab/shared với tsup dual-build (CJS + ESM + d.ts), Zod schemas, Error Codes chuẩn và Ma trận RBAC cho HookLab.
---

# Skill: `hooklab-shared-contract`

## Mục đích
Đảm bảo `@hooklab/shared` là **Single Source of Truth** duy nhất giữa `apps/api` (NestJS/CJS) và `apps/web` (Next.js/ESM), loại bỏ hoàn toàn lỗi `ERR_REQUIRE_ESM` và lệch schema.

## Quy trình thực thi chuẩn
1. **Định nghĩa Zod Schema trước:** Mọi DTO request/response phải viết bằng Zod trong `packages/shared/src/schemas/`.
2. **Export Type suy diễn:** Dùng `z.infer<typeof Schema>` thay vì viết interface rời rạc.
3. **Đồng bộ Error Codes & RBAC:** Khai báo 11 Error Codes và `PERMISSION_MATRIX` (`OWNER | EDITOR | VIEWER`) khớp 100% với `docs/API_CONTRACT.md` và `docs/PRD.md`.
4. **Dual-build bằng `tsup`:** Luôn cấu hình `format: ['cjs', 'esm']`, `dts: true`, và `exports` map chuẩn trong `package.json`.
5. **Kiểm tra sau build:** Chạy script kiểm tra dual-build (`scripts/verify-dual-build.mjs`) để xác nhận cả `require()` và `import()` đều hoạt động.
