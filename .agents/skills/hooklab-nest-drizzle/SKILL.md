---
name: hooklab-nest-drizzle
description: Xây dựng Backend NestJS 11 (Fastify Adapter) 3 lớp với Drizzle ORM, Cursor-based Pagination, Partial GIN Index JSONB, LRU Cache và Cron Retention.
---

# Skill: `hooklab-nest-drizzle`

## Mục đích
Chuẩn hóa toàn bộ tầng Backend `apps/api`: tách bạch `Controller -> Service -> Repository`, cấu hình Fastify raw body parser (`<= 1MB`), tối ưu query PostgreSQL với Drizzle ORM, và đảm bảo không bao giờ dùng `OFFSET` pagination trên bảng log.

## Quy trình thực thi chuẩn
1. **Env Fail-fast:** Validate biến môi trường bằng Zod ngay tại `src/config/env.ts` trước khi gọi `NestFactory.create()`.
2. **3-Layer Boundary:**
   - `Controller`: `@Roles(...)`, `ZodValidationPipe`, gọi `Service`.
   - `Service`: Transaction (`db.transaction`), `lru-cache` (TTL 60s), `SseHubService`.
   - `Repository`: Drizzle queries thuần túy, Cursor pagination `(created_at, id) < ($ts, $id)`.
3. **Database Indexing:** Đảm bảo 3 index bắt buộc (`idx_captured_requests_cursor`, `idx_captured_requests_body_json_gin`, `idx_captured_requests_expires_at`).
4. **Retention Cron:** Chạy mỗi giờ xóa theo batch `LIMIT 5000` để không lock bảng.
