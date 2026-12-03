# Security & Performance Rules — HookLab

1. **Chống SSRF Tuyệt Đối cho Replay Engine:**
   - Trước mỗi request replay (và mỗi lần retry), `SsrfGuardService` phải `dns.lookup` tất cả IPv4/IPv6 của hostname.
   - Chặn tuyệt đối: Loopback (`127.0.0.0/8`, `::1`), Private RFC1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), Link-Local / Cloud Metadata (`169.254.0.0/16`, `fe80::/10`), CGNAT (`100.64.0.0/10`), ULA (`fc00::/7`), Unspecified (`0.0.0.0/8`, `::`).
   - Bắt buộc gọi `fetch` với `redirect: 'manual'` và timeout `10.000ms`. Gặp `3xx` -> trả `422 SSRF_BLOCKED` ngay, không follow.
   - Retry tối đa **3 lần** với Exponential Backoff `1s -> 2s -> 4s` chỉ cho lỗi mạng hoặc `5xx` (cấm retry `4xx` hoặc `SSRF_BLOCKED`).

2. **Body Limit & Safe Raw/JSON Parse (Ingest `/m/:slug/*`):**
   - Giới hạn body tối đa `1MB` (`1,048,576` bytes); vượt ngưỡng trả `413 PAYLOAD_TOO_LARGE`.
   - Fastify custom parser phải giữ nguyên `body_raw` kể cả khi JSON sai cú pháp; `body_json` được parse trong `try/catch` (lỗi -> `null`).

3. **Rate Limiting (`@nestjs/throttler`):**
   - Ingest `/m/:slug/*`: `120 requests / phút / IP`.
   - Replay `POST /api/requests/:id/replay`: `30 requests / phút / IP`.

4. **SSE Stability & Memory Safety:**
   - Bắt buộc gửi `heartbeat` mỗi **15 giây** và set header `X-Accel-Buffering: no`.
   - Bắt buộc dùng RxJS `finalize()` để giải phóng subscription khỏi `SseHubService` ngay khi client đóng kết nối.

5. **Database & Query Performance:**
   - **Cấm** dùng `OFFSET` pagination cho `captured_requests`. Bắt buộc dùng Cursor-based pagination với index `(endpoint_id, created_at DESC, id DESC)`.
   - Deep Search JSONB phải đi qua cột `body_json` để tận dụng Partial GIN Index (`WHERE body_json IS NOT NULL`).
   - Cron Job retention 7 ngày phải xóa theo batch (`LIMIT 5000`) dựa trên index `expires_at` để không lock bảng.

6. **Frontend DOM & Hydration Safety:**
   - Live Stream danh sách request bắt buộc dùng `@tanstack/react-virtual` + **Ring Buffer tối đa 200 items** + **dedup theo `id`**.
   - Relative timestamps (`2s ago`) chỉ format ở client sau khi mounted để tránh Hydration Mismatch.
   - Tôn trọng `prefers-reduced-motion` cho toàn bộ animation.
