/**
 * Safely parses a raw request body string into a JSON value.
 * Returns `null` when the body is null, empty/whitespace-only, or malformed JSON,
 * ensuring webhook ingest never rejects payloads due to invalid JSON syntax.
 */
export function safeParseJson(raw: string | null): unknown | null {
  if (raw === null || raw.trim().length === 0) {
    return null;
  }

  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}
