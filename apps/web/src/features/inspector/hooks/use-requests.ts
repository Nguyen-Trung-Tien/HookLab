'use client';

import { useQuery } from '@tanstack/react-query';
import type {
  CapturedRequestDetailDto,
  CapturedRequestSummaryDto,
  PaginatedResponse,
} from '@hooklab/shared';
import { apiClient } from '@/lib/api-client';

export interface RequestStreamFilters {
  method?: string;
  status?: number;
  q?: string;
  jsonQuery?: string;
}

function hasActiveFilters(filters?: RequestStreamFilters): boolean {
  if (!filters) return false;
  return Boolean(filters.method || filters.status || filters.q || filters.jsonQuery);
}

export function useEndpointRequestsQuery(
  endpointId: string | null,
  filters?: RequestStreamFilters,
) {
  const active = hasActiveFilters(filters);
  const queryKey = active ? ['requests', endpointId, filters] : ['requests', endpointId];

  return useQuery({
    queryKey,
    queryFn: () => {
      const params = new URLSearchParams({ limit: '50' });
      if (filters?.method) params.set('method', filters.method);
      if (filters?.status !== undefined) params.set('status', String(filters.status));
      if (filters?.q) params.set('q', filters.q);
      if (filters?.jsonQuery) params.set('jsonQuery', filters.jsonQuery);

      return apiClient<PaginatedResponse<CapturedRequestSummaryDto>>(
        `/api/endpoints/${endpointId}/requests?${params.toString()}`,
      );
    },
    enabled: Boolean(endpointId),
    retry: (failureCount, error) => {
      if (error instanceof Error && 'status' in error && (error as { status: number }).status === 400) {
        return false;
      }
      return failureCount < 2;
    },
  });
}

export function useRequestDetailQuery(requestId: string | null) {
  return useQuery({
    queryKey: ['request', requestId],
    queryFn: () => apiClient<CapturedRequestDetailDto>(`/api/requests/${requestId}`),
    enabled: Boolean(requestId),
  });
}
