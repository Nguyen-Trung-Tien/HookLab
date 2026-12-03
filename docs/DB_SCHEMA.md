# Database Schema — HookLab (PostgreSQL 16+ & Drizzle ORM)

## 1. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ workspace_members : "belongs to"
    workspaces ||--o{ workspace_members : "has"
    workspaces ||--o{ endpoints : "owns"
    users ||--o{ endpoints : "creates"
    endpoints ||--o{ mock_rules : "has"
    endpoints ||--o{ captured_requests : "captures"
    mock_rules ||--o{ captured_requests : "matches"
    captured_requests ||--o{ replay_logs : "replayed by"
    users ||--o{ replay_logs : "triggers"
```

---

## 2. Đặc tả chi tiết 7 Bảng PostgreSQL

### Enums
- `workspace_role`: `'OWNER' | 'EDITOR' | 'VIEWER'`
- `replay_status`: `'PENDING' | 'SUCCESS' | 'FAILED'`

### Bảng 1: `users`
| Cột | Kiểu Drizzle (PG) | Ràng buộc | Mô tả |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID người dùng |
| `email` | `varchar(255)` | `NOT NULL UNIQUE` | Email định danh |
| `name` | `varchar(120)` | `NOT NULL` | Tên hiển thị |
| `avatar_url` | `text` | `NULLABLE` | URL ảnh đại diện |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm cập nhật |

### Bảng 2: `workspaces`
| Cột | Kiểu Drizzle (PG) | Ràng buộc | Mô tả |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID workspace |
| `name` | `varchar(120)` | `NOT NULL` | Tên workspace |
| `slug` | `varchar(64)` | `NOT NULL UNIQUE` | Slug định danh |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm cập nhật |

### Bảng 3: `workspace_members`
| Cột | Kiểu Drizzle (PG) | Ràng buộc | Mô tả |
| --- | --- | --- | --- |
| `workspace_id` | `uuid` | `NOT NULL FK -> workspaces.id ON DELETE CASCADE` | ID workspace |
| `user_id` | `uuid` | `NOT NULL FK -> users.id ON DELETE CASCADE` | ID user |
| `role` | `workspace_role` | `NOT NULL DEFAULT 'VIEWER'` | Quyền trong workspace |
| `joined_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm tham gia |
- **Primary Key:** Composite PK `(workspace_id, user_id)`.

### Bảng 4: `endpoints`
| Cột | Kiểu Drizzle (PG) | Ràng buộc | Mô tả |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID endpoint |
| `workspace_id` | `uuid` | `NOT NULL FK -> workspaces.id ON DELETE CASCADE` | Workspace sở hữu |
| `name` | `varchar(120)` | `NOT NULL` | Tên endpoint |
| `slug` | `varchar(64)` | `NOT NULL UNIQUE` | Slug cho `/m/:slug/*` |
| `description` | `text` | `NULLABLE` | Ghi chú mục đích |
| `is_active` | `boolean` | `NOT NULL DEFAULT true` | Bật/tắt nhận request |
| `created_by` | `uuid` | `NULLABLE FK -> users.id ON DELETE SET NULL` | Người tạo |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm cập nhật |

### Bảng 5: `mock_rules`
| Cột | Kiểu Drizzle (PG) | Ràng buộc | Mô tả |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID mock rule |
| `endpoint_id` | `uuid` | `NOT NULL FK -> endpoints.id ON DELETE CASCADE` | Endpoint áp dụng |
| `name` | `varchar(120)` | `NOT NULL` | Tên rule |
| `priority` | `integer` | `NOT NULL DEFAULT 100` | Thứ tự ưu tiên (`ASC`) |
| `is_active` | `boolean` | `NOT NULL DEFAULT true` | Bật/tắt rule |
| `match_method` | `varchar(16)` | `NULLABLE` | `GET/POST/...` (`NULL` = mọi method) |
| `match_path` | `varchar(255)` | `NULLABLE` | Path suffix match (`NULL` = mọi path) |
| `match_headers` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Key-value headers cần khớp |
| `status_code` | `integer` | `NOT NULL DEFAULT 200` | HTTP status trả về (`100-599`) |
| `response_headers` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Headers trả về |
| `response_body` | `text` | `NOT NULL DEFAULT ''` | Body trả về |
| `delay_ms` | `integer` | `NOT NULL DEFAULT 0 CHECK (delay_ms >= 0 AND delay_ms <= 10000)` | Độ trễ giả lập (ms) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm tạo |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm cập nhật |

### Bảng 6: `captured_requests`
| Cột | Kiểu Drizzle (PG) | Ràng buộc | Mô tả |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID request |
| `endpoint_id` | `uuid` | `NOT NULL FK -> endpoints.id ON DELETE CASCADE` | Endpoint nhận |
| `method` | `varchar(16)` | `NOT NULL` | HTTP Method |
| `path` | `text` | `NOT NULL` | Request path đầy đủ |
| `query_params` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Query parameters |
| `headers` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Request headers (lowercase keys) |
| `body_raw` | `text` | `NULLABLE` | Raw body nguyên bản (<= 1MB) |
| `body_json` | `jsonb` | `NULLABLE` | Parsed JSON (null nếu không phải JSON hợp lệ) |
| `body_size_bytes` | `integer` | `NOT NULL DEFAULT 0` | Kích thước raw body (bytes) |
| `source_ip` | `varchar(64)` | `NULLABLE` | IP nguồn (tôn trọng proxy header tin cậy) |
| `matched_rule_id` | `uuid` | `NULLABLE FK -> mock_rules.id ON DELETE SET NULL` | Rule đã khớp (nếu có) |
| `response_status` | `integer` | `NOT NULL` | HTTP status đã trả cho sender |
| `latency_ms` | `integer` | `NOT NULL` | Thời gian xử lý (ms) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm nhận |
| `expires_at` | `timestamptz` | `NOT NULL` | Thời điểm hết hạn (`created_at + 7 days`) |

### Bảng 7: `replay_logs`
| Cột | Kiểu Drizzle (PG) | Ràng buộc | Mô tả |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | ID replay log |
| `captured_request_id` | `uuid` | `NOT NULL FK -> captured_requests.id ON DELETE CASCADE` | Request gốc |
| `triggered_by` | `uuid` | `NULLABLE FK -> users.id ON DELETE SET NULL` | User thực hiện replay |
| `target_url` | `text` | `NOT NULL` | URL đích (đã qua SSRF Guard) |
| `request_method` | `varchar(16)` | `NOT NULL` | Method gửi đi |
| `request_headers` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Headers gửi đi |
| `request_body` | `text` | `NULLABLE` | Body gửi đi |
| `status` | `replay_status` | `NOT NULL DEFAULT 'PENDING'` | Trạng thái replay |
| `response_status` | `integer` | `NULLABLE` | HTTP status nhận từ target |
| `response_headers` | `jsonb` | `NULLABLE` | Headers nhận từ target |
| `response_body` | `text` | `NULLABLE` | Body nhận từ target |
| `attempt_count` | `integer` | `NOT NULL DEFAULT 1` | Số lần đã thử (tối đa 3) |
| `duration_ms` | `integer` | `NULLABLE` | Tổng thời gian (ms) |
| `error_message` | `text` | `NULLABLE` | Thông báo lỗi nếu FAILED |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Thời điểm tạo |

---

## 3. Chiến lược Indexing Bắt Buộc

1. **Cursor-based Pagination trên `captured_requests` (CẤM dùng `OFFSET`):**
   ```sql
   CREATE INDEX idx_captured_requests_cursor
   ON captured_requests (endpoint_id, created_at DESC, id DESC);
   ```
   Query luôn dùng tuple comparison: `(created_at, id) < ($cursorCreatedAt, $cursorId)`.

2. **Partial GIN Index cho Deep Search `JSONB`:**
   ```sql
   CREATE INDEX idx_captured_requests_body_json_gin
   ON captured_requests USING GIN (body_json jsonb_path_ops)
   WHERE body_json IS NOT NULL;
   ```
   Giảm dung lượng index và tăng tốc query `@>` / `jsonb_path_exists` chỉ trên các row có JSON hợp lệ.

3. **B-Tree Index trên `expires_at` cho Cron Job Retention:**
   ```sql
   CREATE INDEX idx_captured_requests_expires_at
   ON captured_requests (expires_at);
   ```
   Cron Job chạy mỗi giờ xóa theo batch `5000` rows (`DELETE FROM captured_requests WHERE id IN (SELECT id FROM captured_requests WHERE expires_at < NOW() LIMIT 5000)`) để tránh lock bảng và bloat WAL.

4. **Index phụ trợ:**
   - `idx_endpoints_workspace_id` trên `endpoints (workspace_id)`
   - `idx_mock_rules_endpoint_priority` trên `mock_rules (endpoint_id, priority ASC, created_at ASC) WHERE is_active = true`
   - `idx_replay_logs_captured_request_id` trên `replay_logs (captured_request_id, created_at DESC)`

---

## 4. Quy tắc Transaction & Seed Data

### Quy tắc Database Transaction
- Mọi thao tác ghi đa bảng (ví dụ: tạo Workspace + thêm `OWNER` vào `workspace_members`, hoặc xóa Endpoint + dọn cache) phải bọc trong `db.transaction(async (tx) => { ... })`.
- Không thực hiện network call (như Replay HTTP fetch) bên trong Transaction để tránh giữ connection pool quá lâu.

### Seed Data Mẫu (Idempotent `onConflictDoNothing`)
- **3 Users:**
  1. `00000000-0000-4000-8000-000000000001` — `owner@hooklab.dev` (`Minh Owner`)
  2. `00000000-0000-4000-8000-000000000002` — `editor@hooklab.dev` (`Lan Editor`)
  3. `00000000-0000-4000-8000-000000000003` — `viewer@hooklab.dev` (`Huy Viewer`)
- **1 Workspace mặc định:** `00000000-0000-4000-8000-000000000010` — `HookLab Default`, `slug: 'default'`
- **3 `workspace_members`:** Map 3 user trên vào `default` workspace với role tương ứng `OWNER`, `EDITOR`, `VIEWER`.
- **2 Endpoints mẫu:** `stripe-webhooks` (active) và `github-events` (active), kèm 2 `mock_rules` mẫu (priority `10` và `100`).
