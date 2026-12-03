---
name: hooklab-next-ide-ui
description: Xây dựng giao diện Next.js 15/16 IDE-style (h-dvh overflow-hidden), tách biệt 3 loại State, @tanstack/react-virtual + Ring Buffer 200 items, Motion presets, và i18n next-intl.
---

# Skill: `hooklab-next-ide-ui`

## Mục đích
Đảm bảo giao diện HookLab đạt trải nghiệm Dev Tool mượt mà (60fps ngay cả khi burst 500 req/s), không dính lỗi Hydration Mismatch với timestamp, và tuân thủ chặt chẽ Design System Dark-first.

## Quy trình thực thi chuẩn
1. **Tách biệt 3 loại State:**
   - Server State -> TanStack Query v5.
   - Live Stream State -> `useSSEStream` (đẩy vào TanStack Query cache với Ring Buffer `MAX_BUFFER = 200` + dedup theo `id`).
   - UI State -> Zustand (không lưu server entities).
2. **Virtualization:** Danh sách request ở Middle Pane (`w-80`) bắt buộc dùng `@tanstack/react-virtual`.
3. **Hydration-safe Timestamps:** Format thời gian tương đối (`2s ago`) chỉ chạy sau khi component mounted (`useEffect`), render ISO UTC trong `title` tooltip.
4. **Motion & Keyboard Shortcuts:** Tập trung preset tại `components/motion/presets.ts`, bọc `MotionConfig reducedMotion="user"`, hỗ trợ `J`/`K`, `R`, `/`, `Esc`.
5. **i18n (`next-intl`):** Cookie `NEXT_LOCALE` (`vi`/`en`), type-safe keys, cấm dịch raw payload.
