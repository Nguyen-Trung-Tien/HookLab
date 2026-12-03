# Product Requirements Document (PRD) — HookLab

## 1. Mục tiêu sản phẩm
**HookLab** giải quyết bài toán debug Webhook từ bên thứ ba (Stripe, GitHub, SePay, ZaloPay...) và giả lập API Backend trong quá trình phát triển phần mềm:
1. **Nhận & soi request tức thì:** Tạo URL công khai `/m/:slug/*` nhận mọi HTTP method, hiển thị real-time trên giao diện IDE-style với độ trễ ingest `< 50ms`.
2. **Giả lập phản hồi linh hoạt (Dynamic Mock Rules):** Trả về custom status, headers, body, và độ trễ (`delay_ms` tối đa `10.000ms`) theo rule ưu tiên (`priority ASC`).
3. **Replay & Forward an toàn:** Chỉnh sửa payload/header và bắn lại tới server đích với cơ chế Exponential Backoff 3 lần (`1s -> 2s -> 4s`) cùng lớp bảo vệ chống SSRF.
4. **Truy vết & So sánh chuyên sâu:** Tìm kiếm sâu bên trong JSON payload (`JSONB` + Partial GIN Index) và so sánh diff giữa 2 request.

---

## 2. User Personas
| Persona | Vai trò | Nhu cầu chính |
| --- | --- | --- |
| **Minh (Backend / Integration Dev)** | `OWNER` | Tạo endpoint nhanh, cấu hình mock response cho webhook lỗi, replay payload về `staging` để tái hiện bug. |
| **Lan (Frontend / Mobile Dev)** | `EDITOR` | Tạo/chỉnh sửa Mock Rules (200/400/500, `delay_ms`) để test loading, error states trên UI khi BE chưa xong. |
| **Huy (QA / Support Engineer)** | `VIEWER` | Xem log webhook real-time, deep-search theo `order_id` hoặc `transaction_id` trong JSONB, so sánh diff payload. |

---

## 3. Phân quyền RBAC & Cơ chế Quick Switch Role (v1)

### 3.1. Ma trận RBAC (3 Roles: `OWNER`, `EDITOR`, `VIEWER`)
| Action | Resource | `OWNER` | `EDITOR` | `VIEWER` |
| --- | --- | :---: | :---: | :---: |
| Xem thông tin Workspace & User hiện tại | `workspaces`, `users` | ✅ | ✅ | ✅ |
| Xem danh sách & chi tiết Endpoint | `endpoints` | ✅ | ✅ | ✅ |
| Tạo / Sửa / Bật-Tắt Endpoint | `endpoints` | ✅ | ✅ | ❌ |
| Xóa Endpoint | `endpoints` | ✅ | ❌ | ❌ |
| Xem danh sách Mock Rules | `mock_rules` | ✅ | ✅ | ✅ |
| Tạo / Sửa / Xóa Mock Rules | `mock_rules` | ✅ | ✅ | ❌ |
| Xem Live Stream (SSE) & Chi tiết Request | `captured_requests` | ✅ | ✅ | ✅ |
| Deep Search JSONB & JSON Diff | `captured_requests` | ✅ | ✅ | ✅ |
| Xóa lịch sử Request của Endpoint | `captured_requests` | ✅ | ❌ | ❌ |
| Thực hiện Replay / Forward Request | `replay_logs` | ✅ | ✅ | ❌ |
| Xem lịch sử Replay Logs | `replay_logs` | ✅ | ✅ | ✅ |
| Quản lý thành viên Workspace (v2) | `workspace_members` | ✅ | ❌ | ❌ |

### 3.2. Cơ chế Quick Switch Role (v1)
Để phục vụ demo/đánh giá nhanh mà **không cần sửa DB Schema khi nâng cấp lên Auth thật (JWT/OAuth2)**:
- Database vẫn thiết kế đầy đủ 3 bảng `users`, `workspaces`, `workspace_members` với composite PK `(workspace_id, user_id)` và enum `workspace_role` (`OWNER | EDITOR | VIEWER`).
- Hệ thống seed sẵn **3 user mẫu** thuộc **1 workspace mặc định** (`slug: 'default'`):
  - `owner@hooklab.dev` -> `OWNER`
  - `editor@hooklab.dev` -> `EDITOR`
  - `viewer@hooklab.dev` -> `VIEWER`
- Ở phiên bản v1, client gửi header HTTP: `x-demo-role: OWNER | EDITOR | VIEWER` (mặc định `OWNER` nếu không truyền trong môi trường dev, hoặc cấu hình qua Role Switcher trên Topbar FE).
- Guard `DemoAuthGuard` tại Backend đọc `x-demo-role`, map trực tiếp tới user tương ứng trong bảng `users` + `workspace_members`, gắn `req.actor = { userId, workspaceId, role }` vào request context. Khi chuyển sang Auth thật ở v2, chỉ cần thay `DemoAuthGuard` bằng `JwtAuthGuard` mà **không thay đổi bất kỳ Service, Repository hay Schema nào**.

---

## 4. Functional Requirements, Acceptance Criteria & Edge Cases

### FR-01: Endpoint Management (`/m/:slug/*`)
- **Mô tả:** Cho phép tạo, sửa, bật/tắt (`is_active`), xóa endpoint. Mỗi endpoint có `slug` duy nhất toàn hệ thống (URL-safe, `3-64` ký tự, `[a-z0-9-]`).
- **Acceptance Criteria:**
  - `POST /api/endpoints` tạo endpoint thành công, trả về full ingest URL `/m/:slug`.
  - `/m/:slug` và `/m/:slug/*` chấp nhận **mọi HTTP method** (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`, `HEAD`).
- **Edge Cases:**
  - Trùng `slug` -> trả `409 CONFLICT`.
  - Endpoint đang tắt (`is_active = false`) -> trả `410 ENDPOINT_INACTIVE` và **không** lưu vào `captured_requests`.
  - Request không gửi `Content-Type: application/json` hoặc gửi JSON sai cú pháp -> vẫn lưu `body_raw` bình thường, `body_json = null`, không trả lỗi 400 cho bên gửi webhook.

### FR-02: Live Request Inspector (Real-time SSE)
- **Mô tả:** Hiển thị request vừa ingest ngay lập tức lên giao diện thông qua SSE `GET /api/stream/endpoints/:id`.
- **Acceptance Criteria:**
  - Request mới xuất hiện trên UI trong `< 200ms` sau khi ingest xong.
  - Server gửi event `heartbeat` mỗi **15 giây** (`: heartbeat\n\n` hoặc `event: heartbeat`) để giữ kết nối qua Nginx/Cloudflare proxy.
  - Hỗ trợ `Last-Event-ID` để client tự động bù lại các request bị lỡ khi rớt mạng ngắn hạn (tối đa 50 events gần nhất).
- **Edge Cases:**
  - Client đóng tab hoặc mất mạng -> Observable `finalize()` phải dọn sạch subscription khỏi `SseHubService` ngay lập tức, không rò rỉ memory.
  - Spam `500 req/s` -> FE giữ tối đa **200 items** trong Ring Buffer và render qua `@tanstack/react-virtual`, không đóng băng trình duyệt.

### FR-03: Dynamic Mock Rules
- **Mô tả:** Đánh giá rule theo thứ tự `priority ASC, created_at ASC` cho các rule có `is_active = true`.
- **Acceptance Criteria:**
  - Điều kiện match hỗ trợ: `match_method` (nullable = any), `match_path` (nullable = any, hỗ trợ exact hoặc prefix `*`), `match_headers` (JSONB key-value exact/case-insensitive key match).
  - Rule đầu tiên khớp sẽ quyết định `status_code`, `response_headers`, `response_body`, và `delay_ms` (`0 <= delay_ms <= 10000`).
  - Nếu không có rule nào khớp -> trả mặc định `200 OK` với JSON `{ "ok": true, "captured": true, "requestId": "<uuid>" }`.
  - Mock rules của endpoint được cache trong `lru-cache` (TTL 60s, invalidate ngay khi có `POST/PATCH/DELETE` rule).
- **Edge Cases:**
  - `delay_ms > 10000` hoặc `< 0` -> Zod reject ngay `400 VALIDATION_ERROR`.
  - Client ngắt kết nối giữa lúc đang `delay_ms` -> hủy timer an toàn, vẫn ghi nhận request đã capture.

### FR-04: Request Replay & Forward
- **Mô tả:** Cho phép `OWNER` / `EDITOR` chỉnh sửa `target_url`, `request_method`, `request_headers`, `request_body` và bắn lại request.
- **Acceptance Criteria:**
  - Lưu log kết quả vào `replay_logs` (`PENDING` -> `SUCCESS | FAILED`, `attempt_count`, `duration_ms`, `response_status`, `response_body`).
  - Khi target trả lỗi mạng hoặc HTTP `5xx`, tự động retry tối đa **3 lần** theo **Exponential Backoff: `1s -> 2s -> 4s`** (không retry lỗi `4xx` hoặc `SSRF_BLOCKED`).
- **Edge Cases (SSRF):**
  - Target URL trỏ tới `localhost`, `127.0.0.1`, `::1`, Private IP (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), Link-Local/Cloud Metadata (`169.254.0.0/16`), CGNAT (`100.64.0.0/10`) -> chặn trước khi gửi bằng DNS lookup + IP check, trả `422 SSRF_BLOCKED`.
  - Target URL trả `301/302/307/308` redirect sang IP nội bộ -> dùng `redirect: 'manual'`, không tự động follow redirect.

### FR-05: JSON Diff Viewer & Deep Search JSONB
- **Mô tả:** Tìm kiếm sâu bên trong `captured_requests.body_json` bằng PostgreSQL JSONB containment/path query và so sánh 2 request side-by-side.
- **Acceptance Criteria:**
  - Filter theo `method`, `status`, `q` (search text/path), và `jsonQuery` (ví dụ `data.object.id=ord_123` hoặc `@>` JSONB) tận dụng Partial GIN Index.
  - Chọn 2 request bất kỳ để xem JSON Diff (added/removed/modified keys).

### FR-06: Quốc tế hóa (i18n `vi` / `en`)
- **Mô tả:** Chuyển đổi ngôn ngữ `vi <-> en` tức thì không reload trang thông qua cookie `NEXT_LOCALE` + `next-intl`.
- **Edge Cases:**
  - Tuyệt đối **không** dịch dữ liệu raw (headers, JSON body, URL path) của request.

---

## 5. Non-Functional Requirements (NFRs)
- **Ingest Latency:** `< 50ms` (p95, không tính `delay_ms` của mock rule).
- **Body Limit:** Tối đa `1MB` (`1,048,576` bytes) cho mỗi ingest request; vượt quá trả `413 PAYLOAD_TOO_LARGE`.
- **Rate Limit (`@nestjs/throttler`):**
  - Ingest `/m/:slug/*`: `120 requests / phút / IP`.
  - Replay `POST /api/requests/:id/replay`: `30 requests / phút / IP`.
  - Trả `429 RATE_LIMIT_EXCEEDED` khi vượt ngưỡng.
- **Data Retention:** Tự động xóa `captured_requests` có `expires_at < NOW()` (mặc định `created_at + 7 days`) bằng Cron Job chạy theo batch (ví dụ `5000` rows/lần) để không lock bảng.
