'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateEndpointDto, EndpointDto } from '@hooklab/shared';
import { apiClient } from '@/lib/api-client';
import { useUiStore } from '@/stores/ui-store';

export function useEndpointsQuery() {
  const demoRole = useUiStore((state) => state.demoRole);

  return useQuery({
    queryKey: ['endpoints', demoRole],
    queryFn: () => apiClient<EndpointDto[]>('/api/endpoints'),
  });
}

export function useCreateEndpointMutation() {
  const queryClient = useQueryClient();
  const setSelectedEndpointId = useUiStore((state) => state.setSelectedEndpointId);

  return useMutation({
    mutationFn: (payload: CreateEndpointDto) =>
      apiClient<EndpointDto>('/api/endpoints', {
        method: 'POST',
        body: payload,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['endpoints'] });
      setSelectedEndpointId(created.id);
    },
  });
}
