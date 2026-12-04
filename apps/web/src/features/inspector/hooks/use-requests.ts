'use client';

import { useQuery } from '@tanstack/react-query';
import type {
  CapturedRequestDetailDto,
  CapturedRequestSummaryDto,
  PaginatedResponse,
} from '@hooklab/shared';
import { apiClient } from '@/lib/api-client';

export function useEndpointRequestsQuery(endpointId: string | null) {
  return useQuery({
    queryKey: ['requests', endpointId],
    queryFn: () =>
      apiClient<PaginatedResponse<CapturedRequestSummaryDto>>(
        `/api/endpoints/${endpointId}/requests?limit=50`,
      ),
    enabled: Boolean(endpointId),
  });
}

export function useRequestDetailQuery(requestId: string | null) {
  return useQuery({
    queryKey: ['request', requestId],
    queryFn: () => apiClient<CapturedRequestDetailDto>(`/api/requests/${requestId}`),
    enabled: Boolean(requestId),
  });
}
