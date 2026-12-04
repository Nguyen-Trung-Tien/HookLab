'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  CapturedRequestSummaryDtoSchema,
  type CapturedRequestSummaryDto,
  type PaginatedResponse,
} from '@hooklab/shared';
import { webEnv } from '@/config/env';
import { useUiStore } from '@/stores/ui-store';

export const MAX_STREAM_BUFFER = 200;
const BASE_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const FLASH_DURATION_MS = 600;

/**
 * Prepends an incoming captured request into a bounded Ring Buffer (max 200 items)
 * while deduplicating by `id`.
 */
export function mergeStreamRequest(
  existing: readonly CapturedRequestSummaryDto[],
  incoming: CapturedRequestSummaryDto,
): CapturedRequestSummaryDto[] {
  const deduped = existing.filter((item) => item.id !== incoming.id);
  return [incoming, ...deduped].slice(0, MAX_STREAM_BUFFER);
}

/**
 * Subscribes to `/api/stream/endpoints/:id` via EventSource, handles exponential backoff
 * reconnects, and pushes incoming `request.captured` events into TanStack Query cache.
 */
export function useSSEStream(endpointId: string | null) {
  const queryClient = useQueryClient();
  const setSseStatus = useUiStore((state) => state.setSseStatus);
  const [freshRequestIds, setFreshRequestIds] = React.useState<Set<string>>(() => new Set());

  React.useEffect(() => {
    if (!endpointId) {
      setSseStatus('disconnected');
      setFreshRequestIds(new Set());
      return;
    }

    let isDisposed = false;
    let eventSource: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;
    const flashTimers = new Map<string, number>();

    const markFresh = (requestId: string) => {
      setFreshRequestIds((prev) => {
        const next = new Set(prev);
        next.add(requestId);
        return next;
      });

      const existingTimer = flashTimers.get(requestId);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }

      const timer = window.setTimeout(() => {
        flashTimers.delete(requestId);
        if (isDisposed) return;
        setFreshRequestIds((prev) => {
          if (!prev.has(requestId)) return prev;
          const next = new Set(prev);
          next.delete(requestId);
          return next;
        });
      }, FLASH_DURATION_MS);

      flashTimers.set(requestId, timer);
    };

    const connect = () => {
      if (isDisposed) return;
      setSseStatus(attempt === 0 ? 'connecting' : 'reconnecting');

      const streamUrl = `${webEnv.NEXT_PUBLIC_API_URL}/api/stream/endpoints/${endpointId}`;
      const es = new EventSource(streamUrl);
      eventSource = es;

      es.onopen = () => {
        if (isDisposed) return;
        attempt = 0;
        setSseStatus('connected');
      };

      es.addEventListener('request.captured', (event: MessageEvent<string>) => {
        if (isDisposed) return;
        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(event.data);
        } catch {
          return;
        }

        const result = CapturedRequestSummaryDtoSchema.safeParse(parsedJson);
        if (!result.success) return;

        const incoming = result.data;
        queryClient.setQueryData<PaginatedResponse<CapturedRequestSummaryDto>>(
          ['requests', endpointId],
          (prev) => {
            const currentItems = prev?.items ?? [];
            return {
              items: mergeStreamRequest(currentItems, incoming),
              nextCursor: prev?.nextCursor ?? null,
              hasMore: prev?.hasMore ?? false,
            };
          },
        );

        markFresh(incoming.id);
      });

      es.addEventListener('heartbeat', () => {
        if (isDisposed) return;
        setSseStatus('connected');
      });

      es.onerror = () => {
        es.close();
        if (eventSource === es) {
          eventSource = null;
        }
        if (isDisposed) return;

        setSseStatus('reconnecting');
        const delay = Math.min(
          BASE_RECONNECT_DELAY_MS * Math.pow(2, attempt),
          MAX_RECONNECT_DELAY_MS,
        );
        attempt += 1;

        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, delay);
      };
    };

    connect();

    return () => {
      isDisposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      for (const timer of flashTimers.values()) {
        window.clearTimeout(timer);
      }
      flashTimers.clear();
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
      setSseStatus('disconnected');
    };
  }, [endpointId, queryClient, setSseStatus]);

  return { freshRequestIds };
}
