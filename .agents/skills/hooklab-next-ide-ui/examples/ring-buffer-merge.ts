export const RING_BUFFER_LIMIT = 200;

export interface StreamRequestItem {
  id: string;
  createdAt: string;
}

/**
 * Đẩy request mới từ SSE vào đầu danh sách, khử trùng lặp theo `id`
 * và giữ tối đa 200 items để tránh lag DOM khi burst traffic.
 */
export function pushToRingBuffer<T extends StreamRequestItem>(
  current: readonly T[],
  incoming: T,
): T[] {
  if (current.some((item) => item.id === incoming.id)) {
    return [...current];
  }
  return [incoming, ...current].slice(0, RING_BUFFER_LIMIT);
}
