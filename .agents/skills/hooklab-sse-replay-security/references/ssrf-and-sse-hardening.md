# SSRF & SSE Security Reference — HookLab

## 1. Dải IP Bắt Buộc Chặn (`isPrivateOrReservedIp`)
- **IPv4:**
  - `0.0.0.0/8` (Unspecified / Current network)
  - `10.0.0.0/8` (Private RFC1918)
  - `100.64.0.0/10` (CGNAT RFC6598)
  - `127.0.0.0/8` (Loopback)
  - `169.254.0.0/16` (Link-local & AWS/GCP/Azure Cloud Metadata)
  - `172.16.0.0/12` (Private RFC1918)
  - `192.168.0.0/16` (Private RFC1918)
- **IPv6:**
  - `::/128` (Unspecified), `::1/128` (Loopback)
  - `fc00::/7` (Unique Local Address)
  - `fe80::/10` (Link-local)
  - `::ffff:0:0/96` (IPv4-mapped IPv6 — phải trích IPv4 để kiểm tra lại theo danh sách trên!)

## 2. Tại sao cần `redirect: 'manual'`?
Nếu attacker cấu hình server trả về `302 Found` với `Location: http://169.254.169.254/latest/meta-data/`, `fetch()` mặc định sẽ tự động follow redirect mà không đi qua bước DNS check ban đầu. Dùng `redirect: 'manual'` chặn đứng vector tấn công này.
