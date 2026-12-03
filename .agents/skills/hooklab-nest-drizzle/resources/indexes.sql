-- Chiến lược Indexing bắt buộc cho bảng captured_requests (docs/DB_SCHEMA.md)
CREATE INDEX IF NOT EXISTS idx_captured_requests_cursor
  ON captured_requests (endpoint_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_captured_requests_body_json_gin
  ON captured_requests USING GIN (body_json jsonb_path_ops)
  WHERE body_json IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_captured_requests_expires_at
  ON captured_requests (expires_at);

-- Cron Job Batch Delete mẫu (chạy mỗi giờ, không lock bảng)
DELETE FROM captured_requests
WHERE id IN (
  SELECT id FROM captured_requests
  WHERE expires_at < NOW()
  LIMIT 5000
);
