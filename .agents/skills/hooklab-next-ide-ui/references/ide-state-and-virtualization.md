# Frontend IDE & Virtualization Reference — HookLab

## 1. Tại sao phải dùng Ring Buffer 200 items + Deduplicate theo `id`?
- Khi backend bị spam `500 req/s`, nếu `useSSEStream` giữ toàn bộ lịch sử trong state mảng vô hạn, bộ nhớ tab trình duyệt sẽ tăng vọt và Re-render gây treo UI.
- Quy tắc: Khi nhận event `request.captured`:
  1. Kiểm tra `items.some((item) => item.id === incoming.id)` -> nếu trùng thì bỏ qua (tránh duplicate khi `Last-Event-ID` replay).
  2. Prepend item mới lên đầu và `.slice(0, 200)` (Ring Buffer).

## 2. Phòng tránh Hydration Mismatch với Timestamp
- Server (SSR) và Client có thể lệch timezone hoặc mili-giây khi tính `formatRelativeTime(createdAt)`.
- Luôn render một placeholder ổn định hoặc `null` cho relative text trước khi `mounted === true`, hoặc dùng `<time dateTime={iso} suppressHydrationWarning>`.
