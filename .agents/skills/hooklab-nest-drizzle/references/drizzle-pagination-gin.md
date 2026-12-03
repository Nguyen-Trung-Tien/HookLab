# Drizzle ORM & Fastify Patterns — HookLab

## 1. Cursor-based Pagination (Cấm `OFFSET`)
- Cursor được mã hóa Base64 URL-safe từ `${createdAt.toISOString()}|${id}`.
- Truy vấn luôn lấy `limit + 1` dòng để xác định `hasMore = rows.length > limit`.
- Dùng SQL tuple comparison `(created_at, id) < ($cursorCreatedAt, $cursorId)` khớp với `idx_captured_requests_cursor`.

## 2. Partial GIN Index cho Deep Search `JSONB`
- Chỉ index các dòng có `body_json IS NOT NULL` với operator class `jsonb_path_ops`.
- Filter bằng toán tử `@>` (`sql`${capturedRequests.bodyJson} @> ${JSON.stringify(filterObj)}::jsonb``).

## 3. Safe Raw/JSON Parse trên Fastify
- Fastify mặc định từ chối `application/json` bị lỗi cú pháp với HTTP 400.
- Với route `/m/:slug/*`, đăng ký custom content-type parser đọc raw buffer `<= 1MB` thành UTF-8 string (`body_raw`), sau đó `JSON.parse` trong `try/catch` để gán `body_json` (`null` nếu parse thất bại).
