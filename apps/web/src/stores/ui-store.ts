'use client';

import { create } from 'zustand';
import { WORKSPACE_ROLES, type WorkspaceRole } from '@hooklab/shared';

export type RightPaneMode = 'inspector' | 'mock-rules';
export type InspectorTab = 'overview' | 'headers' | 'body' | 'diff';
export type BodyViewMode = 'json' | 'raw';
export type SseConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

interface UiState {
  demoRole: WorkspaceRole;
  selectedEndpointId: string | null;
  selectedRequestId: string | null;
  rightPaneMode: RightPaneMode;
  activeInspectorTab: InspectorTab;
  bodyViewMode: BodyViewMode;
  isSidebarOpen: boolean;
  isInspectorOpen: boolean;
  isReplayDrawerOpen: boolean;
  sseStatus: SseConnectionStatus;
  streamMethodFilter: string;
  streamStatusFilter: string;
  streamSearchInput: string;
  setDemoRole: (role: WorkspaceRole) => void;
  setSelectedEndpointId: (id: string | null) => void;
  setSelectedRequestId: (id: string | null) => void;
  setRightPaneMode: (mode: RightPaneMode) => void;
  setActiveInspectorTab: (tab: InspectorTab) => void;
  setBodyViewMode: (mode: BodyViewMode) => void;
  setSidebarOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;
  setReplayDrawerOpen: (open: boolean) => void;
  setSseStatus: (status: SseConnectionStatus) => void;
  setStreamMethodFilter: (method: string) => void;
  setStreamStatusFilter: (status: string) => void;
  setStreamSearchInput: (search: string) => void;
  resetStreamFilters: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  demoRole: WORKSPACE_ROLES.OWNER,
  selectedEndpointId: null,
  selectedRequestId: null,
  rightPaneMode: 'inspector',
  activeInspectorTab: 'overview',
  bodyViewMode: 'json',
  isSidebarOpen: false,
  isInspectorOpen: false,
  isReplayDrawerOpen: false,
  sseStatus: 'disconnected',
  streamMethodFilter: 'ALL',
  streamStatusFilter: 'ALL',
  streamSearchInput: '',
  setDemoRole: (demoRole) => set({ demoRole }),
  setSelectedEndpointId: (selectedEndpointId) =>
    set({
      selectedEndpointId,
      selectedRequestId: null,
      isInspectorOpen: false,
      isReplayDrawerOpen: false,
    }),
  setSelectedRequestId: (selectedRequestId) => set({ selectedRequestId }),
  setRightPaneMode: (rightPaneMode) => set({ rightPaneMode }),
  setActiveInspectorTab: (activeInspectorTab) => set({ activeInspectorTab }),
  setBodyViewMode: (bodyViewMode) => set({ bodyViewMode }),
  setSidebarOpen: (isSidebarOpen) => set({ isSidebarOpen }),
  setInspectorOpen: (isInspectorOpen) => set({ isInspectorOpen }),
  setReplayDrawerOpen: (isReplayDrawerOpen) => set({ isReplayDrawerOpen }),
  setSseStatus: (sseStatus) => set({ sseStatus }),
  setStreamMethodFilter: (streamMethodFilter) => set({ streamMethodFilter }),
  setStreamStatusFilter: (streamStatusFilter) => set({ streamStatusFilter }),
  setStreamSearchInput: (streamSearchInput) => set({ streamSearchInput }),
  resetStreamFilters: () =>
    set({ streamMethodFilter: 'ALL', streamStatusFilter: 'ALL', streamSearchInput: '' }),
}));
