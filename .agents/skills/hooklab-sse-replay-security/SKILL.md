---
name: hooklab-sse-replay-security
description: Triển khai SSE Hub (RxJS + Heartbeat 15s + Last-Event-ID + finalize cleanup) và Replay Engine chống SSRF (DNS Lookup + redirect manual + Exponential Backoff 1s->2s->4s).
---

# Skill: `hooklab-sse-replay-security`

## Mục đích
Bảo vệ HookLab trước 4 lỗi ngầm nguy hiểm nhất ở tầng mạng và real-time:
1. SSE chết ngầm sau Proxy (Nginx/Cloudflare).
2. SSE Memory Leak khi client đóng tab.
3. SSRF qua DNS Rebinding hoặc `302` Redirect tới Cloud Metadata (`169.254.169.254`).
4. Replay spam hoặc treo kết nối vô thời hạn.

## Quy trình thực thi chuẩn
1. **SSE Hub:** Mỗi `endpointId` giữ 1 `Subject` + `refCount` + in-memory ring buffer 50 events cho `Last-Event-ID`. Merge stream với `interval(15_000)` để phát `heartbeat`, và **bắt buộc** gắn `.pipe(finalize(...))`.
2. **SSRF Guard:** Trước mỗi lần gọi `fetch()` (kể cả trong vòng lặp retry), gọi `dns.lookup(hostname, { all: true })` và kiểm tra mọi IP trả về bằng CIDR blocker.
3. **Manual Redirect:** Luôn truyền `redirect: 'manual'` và `AbortSignal.timeout(10_000)`. Nếu status nằm trong `300..399` -> ném `422 SSRF_BLOCKED`.
4. **Exponential Backoff:** Retry tối đa 3 lần (`1000ms -> 2000ms -> 4000ms`) chỉ khi gặp lỗi mạng hoặc HTTP `5xx`.
