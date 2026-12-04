'use client';

import { create } from 'zustand';
import { WORKSPACE_ROLES, type WorkspaceRole } from '@hooklab/shared';

export type InspectorTab = 'body' | 'headers' | 'query';

interface UiState {
  demoRole: WorkspaceRole;
  selectedEndpointId: string | null;
  selectedRequestId: string | null;
  activeInspectorTab: InspectorTab;
  setDemoRole: (role: WorkspaceRole) => void;
  setSelectedEndpointId: (id: string | null) => void;
  setSelectedRequestId: (id: string | null) => void;
  setActiveInspectorTab: (tab: InspectorTab) => void;
}

export const useUiStore = create<UiState>((set) => ({
  demoRole: WORKSPACE_ROLES.OWNER,
  selectedEndpointId: null,
  selectedRequestId: null,
  activeInspectorTab: 'body',
  setDemoRole: (demoRole) => set({ demoRole }),
  setSelectedEndpointId: (selectedEndpointId) => set({ selectedEndpointId }),
  setSelectedRequestId: (selectedRequestId) => set({ selectedRequestId }),
  setActiveInspectorTab: (activeInspectorTab) => set({ activeInspectorTab }),
}));
