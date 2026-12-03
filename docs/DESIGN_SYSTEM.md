# Design System — HookLab

## 1. Triết lý & Theme: Modern Technical Minimalism (Dark-first)
Giao diện lấy cảm hứng từ **Linear**, **Vercel Dashboard**, và **Postman/Insomnia** — tối ưu mật độ thông tin cao cho developer, độ tương phản sắc nét, không trang trí dư thừa.

### Semantic Color Tokens (CSS Variables / Tailwind v4)
| Token | Dark Mode (Default) | Light Mode | Mục đích |
| --- | --- | --- | --- |
| `--bg-canvas` | `#09090B` | `#FAFAFA` | Nền chính toàn IDE |
| `--bg-surface` | `#111114` | `#FFFFFF` | Sidebar, Panel, Card |
| `--bg-elevated` | `#18181B` | `#F4F4F5` | Hover row, Dropdown, Drawer |
| `--border-subtle` | `#27272A` | `#E4E4E7` | Đường phân chia các pane `1px` |
| `--text-primary` | `#FAFAFA` | `#09090B` | Tiêu đề, JSON key, URL |
| `--text-secondary` | `#A1A1AA` | `#52525B` | Metadata, label, timestamp |
| `--accent-primary` | `#3B82F6` | `#2563EB` | Active tab, CTA button, focus ring |
| `--status-success` | `#22C55E` | `#16A34A` | `2xx`, SSE Live Connected |
| `--status-warn` | `#F59E0B` | `#D97706` | `3xx`, `4xx`, `delay_ms` badge |
| `--status-error` | `#EF4444` | `#DC2626` | `5xx`, `SSRF_BLOCKED`, `FAILED` |

### HTTP Method Badges (Semantic)
- `GET`: `#3B82F6` (Blue) | `POST`: `#22C55E` (Green) | `PUT`/`PATCH`: `#F59E0B` (Amber) | `DELETE`: `#EF4444` (Red) | `OPTIONS`/`HEAD`: `#8B5CF6` (Violet).

---

## 2. Typography
- **UI Sans:** `Inter` / `Geist Sans` (tối ưu đọc bảng, nút, navigation).
- **Monospace:** `JetBrains Mono` với `font-variant-numeric: tabular-nums` cho toàn bộ HTTP status, latency (`ms`), payload size (`bytes`), JSON body, URL path, và timestamp.

---

## 3. Bố cục IDE-Style (`h-dvh overflow-hidden`)
```text
+-----------------------------------------------------------------------+
| Topbar (h-12): Logo | Workspace/Endpoint | SSE Live Dot | Role | i18n |
+---------------+-----------------------+-------------------------------+
| Left Sidebar  | Middle Live Stream    | Right Inspector (flex-1)      |
| (w-60)        | (w-80)                | - Request Header + Copy cURL  |
| - Endpoints   | - Search/Filter/JSONB | - Tabs: Body | Headers | Diff |
| - Mock Rules  | - Virtualized List    | - CodeMirror 6 (Read/Diff)    |
|   Shortcut    |   (@tanstack/react-   | - Replay Action & Logs        |
|               |    virtual, <=200)    |                               |
+---------------+-----------------------+-------------------------------+
```
- **Desktop (`>= 1024px`):** Khóa cứng `h-dvh overflow-hidden`, mỗi cột scroll độc lập.
- **Mobile/Tablet (`< 1024px`):** Left Sidebar chuyển thành Slide-over Drawer; Right Inspector mở dạng Bottom/Full Drawer khi chọn request.

---

## 4. Keyboard Shortcuts (Chuẩn Dev Tool)
| Phím | Hành động | Điều kiện |
| --- | --- | --- |
| `J` / `ArrowDown` | Chọn request tiếp theo trong Live Stream | Không focus trong `<input>` / `<textarea>` / CodeMirror |
| `K` / `ArrowUp` | Chọn request trước đó trong Live Stream | Không focus trong `<input>` / `<textarea>` / CodeMirror |
| `R` | Mở Replay Drawer cho request đang chọn | Role `OWNER` hoặc `EDITOR` |
| `/` | Focus vào ô Search / Deep Search JSONB | Global |
| `Esc` | Đóng Replay Drawer, Rule Modal, hoặc Diff Mode | Global |

---

## 5. Motion System (`components/motion/presets.ts`)
- Mọi cấu hình animation tập trung tại `apps/web/src/components/motion/presets.ts` dùng thư viện `motion`.
- **New Request Flash & Slide:** Item mới từ SSE trượt nhẹ (`y: -8 -> 0`, `opacity: 0 -> 1`, `180ms`) kèm flash highlight viền `--accent-primary` mờ dần trong `600ms`.
- **Tab Indicator:** Dùng `layoutId="inspector-tab-indicator"` cho chuyển đổi mượt giữa `Body`, `Headers`, `Query`, `Diff`, `Replays`.
- **Accessibility:** Bắt buộc bọc hoặc kiểm tra `prefers-reduced-motion` (`MotionConfig reducedMotion="user"`).

---

## 6. Quy chuẩn i18n (`next-intl`)
- Cookie lưu ngôn ngữ: `NEXT_LOCALE` (`'vi'` | `'en'`), chuyển đổi tức thì bằng `router.refresh()` hoặc client state mà **không reload toàn trang**.
- File dictionary: `apps/web/messages/vi.json` và `apps/web/messages/en.json`.
- **TypeScript Strict Key Augmentation:** Khai báo `global.d.ts` cho `IntlMessages = typeof import('./messages/en.json')` để bắt lỗi thiếu key tại thời điểm `pnpm typecheck`.
- **Nguyên tắc bất biến:** **CẤM** dịch dữ liệu raw (JSON payload, HTTP headers, method, URL path, error stack từ target replay).
