'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateMockRuleDto, MockRuleDto, UpdateMockRuleDto } from '@hooklab/shared';
import { apiClient } from '@/lib/api-client';

function sortRulesByPriority(rules: readonly MockRuleDto[]): MockRuleDto[] {
  return [...rules].sort((a, b) => a.priority - b.priority);
}

export function useMockRulesQuery(endpointId: string | null) {
  return useQuery({
    queryKey: ['mock-rules', endpointId],
    queryFn: () => apiClient<MockRuleDto[]>(`/api/endpoints/${endpointId}/rules`),
    enabled: Boolean(endpointId),
  });
}

export function useCreateMockRuleMutation(endpointId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateMockRuleDto) => {
      if (!endpointId) {
        throw new Error('No endpoint selected');
      }
      return apiClient<MockRuleDto>(`/api/endpoints/${endpointId}/rules`, {
        method: 'POST',
        body: payload,
      });
    },
    onSuccess: (created) => {
      if (!endpointId) return;
      queryClient.setQueryData<MockRuleDto[]>(['mock-rules', endpointId], (prev) =>
        sortRulesByPriority([...(prev ?? []), created]),
      );
      void queryClient.invalidateQueries({ queryKey: ['mock-rules', endpointId] });
    },
  });
}

export interface UpdateMockRuleVariables {
  ruleId: string;
  data: UpdateMockRuleDto;
}

export function useUpdateMockRuleMutation(endpointId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ ruleId, data }: UpdateMockRuleVariables) =>
      apiClient<MockRuleDto>(`/api/rules/${ruleId}`, {
        method: 'PATCH',
        body: data,
      }),
    onMutate: async ({ ruleId, data }) => {
      if (!endpointId) return { previous: undefined };
      await queryClient.cancelQueries({ queryKey: ['mock-rules', endpointId] });
      const previous = queryClient.getQueryData<MockRuleDto[]>(['mock-rules', endpointId]);

      if (previous) {
        const next = previous.map((rule) =>
          rule.id === ruleId
            ? {
                ...rule,
                ...data,
                updatedAt: new Date().toISOString(),
              }
            : rule,
        );
        queryClient.setQueryData<MockRuleDto[]>(
          ['mock-rules', endpointId],
          sortRulesByPriority(next),
        );
      }

      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (endpointId && context?.previous) {
        queryClient.setQueryData(['mock-rules', endpointId], context.previous);
      }
    },
    onSettled: () => {
      if (endpointId) {
        void queryClient.invalidateQueries({ queryKey: ['mock-rules', endpointId] });
      }
    },
  });
}

export function useDeleteMockRuleMutation(endpointId: string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ruleId: string) =>
      apiClient<void>(`/api/rules/${ruleId}`, {
        method: 'DELETE',
      }),
    onSuccess: (_data, ruleId) => {
      if (!endpointId) return;
      queryClient.setQueryData<MockRuleDto[]>(['mock-rules', endpointId], (prev) =>
        (prev ?? []).filter((rule) => rule.id !== ruleId),
      );
      void queryClient.invalidateQueries({ queryKey: ['mock-rules', endpointId] });
    },
  });
}
