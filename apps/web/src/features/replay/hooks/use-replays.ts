'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReplayLogDto, ReplayRequestDto } from '@hooklab/shared';
import { apiClient } from '@/lib/api-client';

export function useRequestReplaysQuery(requestId: string | null, enabled = true) {
  return useQuery({
    queryKey: ['replays', requestId],
    queryFn: () => apiClient<ReplayLogDto[]>(`/api/requests/${requestId}/replays`),
    enabled: Boolean(requestId) && enabled,
  });
}

export function useExecuteReplayMutation(requestId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ReplayRequestDto) => {
      if (!requestId) {
        throw new Error('No request selected');
      }
      return apiClient<ReplayLogDto>(`/api/requests/${requestId}/replay`, {
        method: 'POST',
        body: payload,
      });
    },
    onSettled: () => {
      if (requestId) {
        void queryClient.invalidateQueries({ queryKey: ['replays', requestId] });
      }
    },
  });
}
