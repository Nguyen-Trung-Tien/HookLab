'use client';

import { create } from 'zustand';
import { WORKSPACE_ROLES, type WorkspaceRole } from '@hooklab/shared';

export type InspectorTab = 'overview' | 'headers' | 'body';
export type BodyViewMode = 'json' | 'raw';
export type SseConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

interface UiState {
  demoRole: WorkspaceRole;
  selectedEndpointId: string | null;
  selectedRequestId: string | null;
  activeInspectorTab: InspectorTab;
  bodyViewMode: BodyViewMode;
  isSidebarOpen: boolean;
  isInspectorOpen: boolean;
  sseStatus: SseConnectionStatus;
  setDemoRole: (role: WorkspaceRole) => void;
  setSelectedEndpointId: (id: string | null) => void;
  setSelectedRequestId: (id: string | null) => void;
  setActiveInspectorTab: (tab: InspectorTab) => void;
  setBodyViewMode: (mode: BodyViewMode) => void;
  setSidebarOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;
  setSseStatus: (status: SseConnectionStatus) => void;
}

export const useUiStore = create<UiState>((set) => ({
  demoRole: WORKSPACE_ROLES.OWNER,
  selectedEndpointId: null,
  selectedRequestId: null,
  activeInspectorTab: 'overview',
  bodyViewMode: 'json',
  isSidebarOpen: false,
  isInspectorOpen: false,
  sseStatus: 'disconnected',
  setDemoRole: (demoRole) => set({ demoRole }),
  setSelectedEndpointId: (selectedEndpointId) =>
    set({ selectedEndpointId, selectedRequestId: null, isInspectorOpen: false }),
  setSelectedRequestId: (selectedRequestId) => set({ selectedRequestId }),
  setActiveInspectorTab: (activeInspectorTab) => set({ activeInspectorTab }),
  setBodyViewMode: (bodyViewMode) => set({ bodyViewMode }),
  setSidebarOpen: (isSidebarOpen) => set({ isSidebarOpen }),
  setInspectorOpen: (isInspectorOpen) => set({ isInspectorOpen }),
  setSseStatus: (sseStatus) => set({ sseStatus }),
}));
