# System Architecture — HookLab

## 1. Cấu trúc Monorepo

```text
HookLab/
├── apps/
│   ├── api/                 # NestJS 11 + Fastify Adapter + Drizzle ORM
│   └── web/                 # Next.js 15/16 App Router + React 19 + Tailwind v4
├── packages/
│   └── shared/              # @hooklab/shared: Zod schemas, DTO types, Error Codes, RBAC matrix
├── docs/                    # Tài liệu kỹ thuật (Single Source of Truth)
├── .agents/                 # Rules & Skills cho AI Agents
├── package.json             # pnpm workspace root
├── pnpm-workspace.yaml
└── turbo.json               # Turborepo pipeline (typecheck, lint, build)
```

### Quy tắc `@hooklab/shared` (`tsup` dual-build)
- `packages/shared` BẮT BUỘC build qua `tsup` xuất đồng thời:
  - CommonJS (`dist/index.cjs`) cho NestJS (`apps/api`)
  - ES Module (`dist/index.mjs`) cho Next.js (`apps/web`)
  - TypeScript Declarations (`dist/index.d.ts`)
- `package.json` của `@hooklab/shared` phải khai báo đầy đủ `exports` (`import`, `require`, `types`).
- **Cấm tuyệt đối** `apps/api` và `apps/web` import chéo trực tiếp source code của nhau; mọi contract dùng chung đều đi qua `@hooklab/shared`.

---

## 2. Kiến trúc Backend (`apps/api` — 3 lớp chặt chẽ)

```text
HTTP Request (Fastify)
   │
   ▼
[Guards / Throttler / ZodValidationPipe]
   │
   ▼
Controller   ──▶ Chỉ nhận HTTP input, gọi Service, trả DTO chuẩn
   │
   ▼
Service      ──▶ Business logic, LRU Cache, SSE Hub, SSRF Guard, Transaction boundary
   │
   ▼
Repository   ──▶ Drizzle ORM queries, Cursor pagination, Batch delete (không chứa business logic)
   │
   ▼
PostgreSQL 16+
```

- **Env Validation Fail-fast:** Toàn bộ biến môi trường (`DATABASE_URL`, `PORT`, `CORS_ORIGIN`, `ALLOW_LOCAL_REPLAY`, `RETENTION_DAYS`) được parse qua Zod schema ngay khi bootstrap `main.ts`. Thiếu hoặc sai định dạng -> `process.exit(1)` ngay lập tức.
- **Global Exception Filter:** Bắt mọi lỗi (`HttpException`, `ZodError`, Drizzle/PG errors) và chuẩn hóa về `{ code, message, details, timestamp }`.

---

## 3. Kiến trúc Frontend (`apps/web` — Tách biệt 3 loại State)

| Loại State | Công nghệ | Phạm vi & Quy tắc |
| --- | --- | --- |
| **Server State** | **TanStack Query v5** | Workspaces, Endpoints, Mock Rules, Initial Request History (cursor pagination), Replay Logs. |
| **Live Stream State** | **`useSSEStream` hook** | Kết nối `EventSource` tới `/api/stream/endpoints/:id`, đẩy event `request.captured` vào TanStack Query cache theo **Ring Buffer tối đa 200 items** và **deduplicate theo `id`**. |
| **UI State** | **Zustand** | `selectedRequestId`, `diffTargetIds`, `isReplayDrawerOpen`, `isRuleModalOpen`, `activeInspectorTab`, `demoRole`. Không lưu server data vào Zustand. |

---

## 4. Ba Sơ đồ Luồng Cốt Lõi

### Luồng 1: Wildcard Ingest (`/m/:slug/*`) + LRU Mock Rule + Safe Raw/JSON Parse
```mermaid
sequenceDiagram
    autonumber
    participant Client as Webhook Sender
    participant Fastify as Fastify Raw Parser (<=1MB)
    participant IngestSvc as IngestService
    participant Cache as LRU Cache (Mock Rules)
    participant Repo as Drizzle Repository
    participant SSE as SseHubService

    Client->>Fastify: ALL /m/:slug/*
    Fastify->>IngestSvc: rawBody (Buffer/string), headers, query, method, path
    IngestSvc->>Repo: findEndpointBySlug(slug)
    alt Endpoint không tồn tại / is_active = false
        IngestSvc-->>Client: 404 NOT_FOUND / 410 ENDPOINT_INACTIVE
    end
    IngestSvc->>IngestSvc: safeParseJson(rawBody) -> bodyJson | null
    IngestSvc->>Cache: getRules(endpointId)
    alt Cache Miss
        Cache->>Repo: findActiveRulesOrderByPriority(endpointId)
        Repo-->>Cache: rules[] (TTL 60s)
    end
    IngestSvc->>IngestSvc: evaluateRules(method, path, headers) -> matchedRule | null
    opt matchedRule && delay_ms > 0
        IngestSvc->>IngestSvc: await sleep(min(delay_ms, 10000))
    end
    IngestSvc->>Repo: insertCapturedRequest(body_raw, body_json, matched_rule_id, expires_at)
    Repo-->>IngestSvc: capturedRequest
    IngestSvc->>SSE: broadcast(endpointId, capturedRequest)
    IngestSvc-->>Client: matchedRule response OR 200 OK default JSON
```

### Luồng 2: SSE Hub Broadcast + Heartbeat 15s + `finalize()` Cleanup
```mermaid
sequenceDiagram
    autonumber
    participant Browser as Next.js (useSSEStream)
    participant SseCtrl as StreamController
    participant SseHub as SseHubService (RxJS)

    Browser->>SseCtrl: GET /api/stream/endpoints/:id (Last-Event-ID?)
    SseCtrl->>SseHub: subscribe(endpointId, lastEventId)
    opt Có Last-Event-ID hợp lệ
        SseHub-->>Browser: Replay missed events từ in-memory ring buffer (<=50)
    end
    loop Mỗi 15 giây
        SseHub-->>Browser: event: heartbeat (keep-alive qua Proxy)
    end
    Note over Browser,SseHub: Khi IngestService gọi broadcast()
    SseHub-->>Browser: id: <uuid>, event: request.captured, data: <json>
    Note over Browser,SseHub: Khi user đóng tab hoặc mất mạng
    Browser--xSseCtrl: Connection closed
    SseCtrl->>SseHub: RxJS finalize() -> remove Subject / decrement refCount
```

### Luồng 3: Replay Engine + DNS SSRF Guard + `redirect: 'manual'` + Retry
```mermaid
flowchart TD
    A[POST /api/requests/:id/replay] --> B[Parse & Validate URL bằng Zod]
    B --> C[DNS Lookup IPv4/IPv6 hostname]
    C --> D{IP thuộc Private / Loopback / Link-Local / Metadata?}
    D -- Có --> E[Trả 422 SSRF_BLOCKED - Không retry]
    D -- Không --> F[Insert replay_logs status=PENDING]
    F --> G[Fetch với redirect: 'manual', timeout 10s]
    G --> H{Kết quả?}
    H -- 3xx Redirect --> I[Chặn follow redirect -> Lưu FAILED / SSRF_BLOCKED]
    H -- 2xx / 4xx --> J[Cập nhật replay_logs status=SUCCESS]
    H -- 5xx / Network Error --> K{attempt < 3?}
    K -- Có --> L[Exponential Backoff: 1s -> 2s -> 4s] --> C
    K -- Không --> M[Cập nhật replay_logs status=FAILED]
```

---

## 5. Checklist Phòng Tránh 7 Lỗi Ngầm Bắt Buộc

| # | Lỗi ngầm | Nguyên nhân | Giải pháp bắt buộc trong HookLab |
| --- | --- | --- | --- |
| 1 | **ESM/CJS Mismatch (`ERR_REQUIRE_ESM`)** | NestJS chạy CJS trong khi Next.js/Zod mới dùng ESM. | `@hooklab/shared` bắt buộc dùng `tsup` xuất dual-build (`cjs` + `esm` + `.d.ts`) với `exports` map chuẩn. |
| 2 | **SSE chết ngầm sau Proxy** | Nginx/Cloudflare/ALB tự đóng kết nối idle sau 30-60s. | `SseHubService` phát `heartbeat` mỗi **15 giây** và set header `X-Accel-Buffering: no`, `Cache-Control: no-cache`. |
| 3 | **SSE Memory Leak** | Client ngắt kết nối nhưng RxJS `Subject`/listener không được giải phóng. | Bắt buộc dùng RxJS `finalize()` để hủy subscription và dọn Map khi `refCount === 0`. |
| 4 | **SSRF qua 302 Redirect & DNS Rebinding** | Validate URL string không đủ vì DNS có thể trả IP nội bộ hoặc server đích trả `302` về `169.254.169.254`. | DNS lookup kiểm tra IP trước khi gọi (và mỗi lần retry), dùng `redirect: 'manual'` cấm auto-follow redirect. |
| 5 | **Mất Raw Body khi JSON lỗi cú pháp** | Fastify mặc định từ chối request `application/json` bị syntax error với lỗi 400. | Custom Fastify content-type parser giữ nguyên `body_raw` (dạng text <= 1MB), dùng `try/catch JSON.parse` gán `body_json = null` nếu lỗi. |
| 6 | **Hydration Mismatch với Timestamp** | Server render UTC/locale khác với trình duyệt user khi format thời gian tương đối. | Chỉ format relative time (`2s ago`) trong client component sau `useEffect`/mounted, hoặc dùng `suppressHydrationWarning` + ISO UTC tooltip. |
| 7 | **Lag DOM khi spam 500 req/s** | Render hàng nghìn DOM nodes + re-render liên tục làm treo tab trình duyệt. | Kết hợp **Ring Buffer tối đa 200 items** trong cache, **dedup theo `id`**, và **Virtualization** bằng `@tanstack/react-virtual`. |
