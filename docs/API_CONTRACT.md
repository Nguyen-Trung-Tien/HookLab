# API Contract — HookLab

## 1. Quy ước chung & Authentication (v1)
- **Base URL REST API:** `/api/*`
- **Wildcard Ingest URL:** `/m/:slug` và `/m/:slug/*` (không nằm dưới `/api`, không yêu cầu `x-demo-role`)
- **Quick Switch Role Header (v1):**
  - `x-demo-role`: `'OWNER' | 'EDITOR' | 'VIEWER'` (mặc định `'OWNER'` nếu omitted ở dev).
  - `x-workspace-id` (optional): UUID workspace; mặc định fallback về seeded default workspace (`00000000-0000-4000-8000-000000000010`).

---

## 2. Global Response & Error Format (`@hooklab/shared`)

### Success Response
Trả về trực tiếp payload JSON (object hoặc paginated envelope) với HTTP `200` / `201` / `204`.

### Cursor Pagination Envelope (`GET /api/endpoints/:id/requests`)
```json
{
  "items": [ { "...": "..." } ],
  "nextCursor": "MjAyNi0xMi0wNFQwMDowMDowMC4wMDBafHV1aWQ=",
  "hasMore": true
}
```
*Giải thích:* `nextCursor` là Base64 URL-safe của `created_at|id`. Cấm dùng `page`/`offset`.

### Global Error Format
Mọi lỗi đều được chuẩn hóa qua `GlobalExceptionFilter`:
```json
{
  "code": "SSRF_BLOCKED",
  "message": "Target URL resolves to a blocked private or loopback IP address.",
  "details": {
    "hostname": "169.254.169.254"
  },
  "timestamp": "2026-12-04T00:00:00.000Z"
}
```

### Bảng Error Codes chuẩn (`@hooklab/shared`)
| Code | HTTP Status | Mô tả |
| --- | :---: | --- |
| `VALIDATION_ERROR` | `400` | Dữ liệu đầu vào không hợp lệ theo Zod Schema |
| `UNAUTHORIZED` | `401` | Thiếu hoặc sai thông tin định danh actor |
| `FORBIDDEN` | `403` | Role hiện tại (`VIEWER` / `EDITOR`) không đủ quyền thực hiện action |
| `NOT_FOUND` | `404` | Không tìm thấy Workspace, Endpoint, Mock Rule, hoặc Captured Request |
| `CONFLICT` | `409` | Trùng `slug` của Endpoint hoặc Workspace |
| `ENDPOINT_INACTIVE` | `410` | Endpoint đang tắt (`is_active = false`), từ chối ingest |
| `PAYLOAD_TOO_LARGE` | `413` | Body ingest vượt quá `1MB` (`1,048,576` bytes) |
| `RATE_LIMIT_EXCEEDED` | `429` | Vượt ngưỡng `@nestjs/throttler` (`120 req/m` ingest, `30 req/m` replay) |
| `SSRF_BLOCKED` | `422` | Target URL replay trỏ vào Private/Loopback/Metadata IP hoặc trả `3xx` redirect |
| `REPLAY_TARGET_ERROR` | `502` | Server đích replay gặp lỗi kết nối hoặc timeout sau 3 lần retry |
| `INTERNAL_ERROR` | `500` | Lỗi hệ thống không mong đợi |

---

## 3. REST API Endpoints

### 3.1. Health & Auth Context
| Method | Path | Role | Mô tả |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Kiểm tra tình trạng API & PostgreSQL connection |
| `GET` | `/api/auth/me` | `OWNER \| EDITOR \| VIEWER` | Trả về `{ user, workspace, role }` hiện tại theo `x-demo-role` |
| `GET` | `/api/workspaces` | `OWNER \| EDITOR \| VIEWER` | Danh sách workspace mà actor là thành viên |

### 3.2. Endpoints Management
| Method | Path | Role | Request Schema (Zod) | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/endpoints` | `OWNER \| EDITOR \| VIEWER` | Query: `workspaceId?` | `EndpointDto[]` |
| `POST` | `/api/endpoints` | `OWNER \| EDITOR` | `{ name: string(1..120), slug: regex(^[a-z0-9-]{3,64}$), description?: string }` | `201` `EndpointDto` |
| `GET` | `/api/endpoints/:id` | `OWNER \| EDITOR \| VIEWER` | Param: `id: uuid` | `EndpointDto` |
| `PATCH` | `/api/endpoints/:id` | `OWNER \| EDITOR` | `{ name?: string, description?: string \| null, isActive?: boolean }` | `EndpointDto` |
| `DELETE` | `/api/endpoints/:id` | `OWNER` | Param: `id: uuid` | `204 No Content` |

### 3.3. Dynamic Mock Rules
| Method | Path | Role | Request Schema (Zod) | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/endpoints/:id/rules` | `OWNER \| EDITOR \| VIEWER` | Param: `id: uuid` | `MockRuleDto[]` (sort `priority ASC`) |
| `POST` | `/api/endpoints/:id/rules` | `OWNER \| EDITOR` | `{ name, priority(0..9999), isActive?, matchMethod?, matchPath?, matchHeaders?, statusCode(100..599), responseHeaders?, responseBody?, delayMs(0..10000) }` | `201` `MockRuleDto` |
| `PATCH` | `/api/rules/:ruleId` | `OWNER \| EDITOR` | Partial của Create Rule Schema | `MockRuleDto` |
| `DELETE` | `/api/rules/:ruleId` | `OWNER \| EDITOR` | Param: `ruleId: uuid` | `204 No Content` |

### 3.4. Captured Requests & Deep Search JSONB
| Method | Path | Role | Request Schema (Zod) | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/endpoints/:id/requests` | `OWNER \| EDITOR \| VIEWER` | Query: `cursor?`, `limit?(1..100, default 50)`, `method?`, `status?`, `q?`, `jsonQuery?` | `PaginatedResponse<CapturedRequestSummaryDto>` |
| `GET` | `/api/requests/:id` | `OWNER \| EDITOR \| VIEWER` | Param: `id: uuid` | `CapturedRequestDetailDto` (gồm `bodyRaw`, `bodyJson`, `headers`) |
| `DELETE` | `/api/endpoints/:id/requests` | `OWNER` | Param: `id: uuid` | `204 No Content` |

### 3.5. Request Replay & Logs
| Method | Path | Role | Request Schema (Zod) | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/requests/:id/replay` | `OWNER \| EDITOR` | `{ targetUrl: url(http\|https), method?: HttpMethod, headers?: Record<string,string>, body?: string \| null }` | `201` `ReplayLogDto` |
| `GET` | `/api/requests/:id/replays` | `OWNER \| EDITOR \| VIEWER` | Param: `id: uuid` | `ReplayLogDto[]` |

---

## 4. Wildcard Ingest Endpoint (`/m/:slug` & `/m/:slug/*`)
- **HTTP Methods:** `ALL` (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`, `HEAD`).
- **Rate Limit:** `120 req/phút/IP`.
- **Body Limit:** `1MB` (`1,048,576` bytes).
- **Xử lý:**
  1. Tìm endpoint theo `slug`. Không thấy -> `404 NOT_FOUND`. `is_active === false` -> `410 ENDPOINT_INACTIVE`.
  2. Đọc `body_raw` an toàn, parse `body_json` (`try/catch`, lỗi gán `null`).
  3. Đánh giá `mock_rules` từ LRU Cache (`priority ASC, created_at ASC`).
  4. Delay nếu `matchedRule.delay_ms > 0` (tối đa `10,000ms`).
  5. Lưu `captured_requests` (`expires_at = now + 7 days`) và broadcast tới `SseHubService`.
  6. Trả về response của `matchedRule` hoặc mặc định `200 OK` JSON `{ "ok": true, "captured": true, "requestId": "<uuid>" }`.

---

## 5. Server-Sent Events (SSE) Endpoint
- **Path:** `GET /api/stream/endpoints/:id`
- **Role:** `OWNER | EDITOR | VIEWER`
- **Headers trả về:**
  - `Content-Type: text/event-stream`
  - `Cache-Control: no-cache, no-transform`
  - `Connection: keep-alive`
  - `X-Accel-Buffering: no`
- **Reconnect:** Hỗ trợ header `Last-Event-ID` (tự động bù tối đa 50 events gần nhất từ in-memory ring buffer của `SseHubService`).
- **Event Types:**
  1. `request.captured`:
     ```text
     id: 7a1b2c3d-...
     event: request.captured
     data: {"id":"7a1b2c3d-...","endpointId":"...","method":"POST","path":"/m/stripe-webhooks/charge","responseStatus":200,"latencyMs":4,"bodySizeBytes":512,"createdAt":"2026-12-04T00:00:00.000Z"}
     ```
  2. `heartbeat` (mỗi **15 giây**):
     ```text
     event: heartbeat
     data: {"ts":"2026-12-04T00:00:15.000Z"}
     ```
